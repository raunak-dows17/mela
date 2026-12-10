import { Router } from "express";
import { rateLimit } from "express-rate-limit";
import { prisma } from "../../db.js";
import { hashPassword, verifyPassword } from "../../lib/passwords.js";
import { clearSessionCookie, endSession, startSession } from "../../lib/session.js";
import { conflict, unauthorized } from "../../lib/errors.js";
import { loginSchema, orgUpdateSchema, signupSchema, type LoginInput, type SignupInput } from "@mela/shared";
import { requireAuth, requireOrg, validate } from "../../middleware/require-auth.js";
import { toPublicOrg } from "./service.js";
import { deleteImage } from "../../lib/storage.js";

export const authRouter = Router();

const loginLimiter = rateLimit({
  windowMs: 60_000,
  limit: 10,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: { error: { message: "Too many attempts. Please wait a minute." } },
});

const signupLimiter = rateLimit({
  windowMs: 60_000,
  limit: 5,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: { error: { message: "Too many attempts. Please wait a minute." } },
});

// A real bcrypt hash of a throwaway value. Unknown emails still pay for one
// comparison, so response time does not reveal whether an account exists.
const DUMMY_HASH = "$2b$12$yR9z20.lzUz62xMVvTh29.GL4GMssNv0KB02wk7DWyNNWkjvUhz/2";

authRouter.post("/signup", signupLimiter, validate({ body: signupSchema }), async (req, res) => {
  const input = req.body as SignupInput;

  const existing = await prisma.organization.findUnique({ where: { email: input.email } });
  if (existing) throw conflict("An account with this email already exists");

  const org = await prisma.organization.create({
    data: {
      name: input.orgName,
      email: input.email,
      phone: input.phone,
      passwordHash: await hashPassword(input.password),
      description: input.description || null,
      logoUrl: input.logoUrl || null,
    },
  });

  await startSession(org.id, req, res);
  res.status(201).json({ organization: toPublicOrg(org) });
});

authRouter.post("/login", loginLimiter, validate({ body: loginSchema }), async (req, res) => {
  const input = req.body as LoginInput;

  const org = await prisma.organization.findUnique({ where: { email: input.email } });
  // Same message and roughly the same work for unknown email and wrong password.
  const passwordMatches = await verifyPassword(input.password, org?.passwordHash ?? DUMMY_HASH);
  if (!org || !passwordMatches) {
    throw unauthorized("Email or password is incorrect.");
  }
  if (!org.isActive) throw unauthorized("This account has been deactivated");

  await startSession(org.id, req, res);
  res.json({ organization: toPublicOrg(org) });
});

authRouter.post("/logout", async (req, res) => {
  await endSession(req);
  clearSessionCookie(res);
  res.json({ ok: true });
});

authRouter.get("/me", requireAuth, (req, res) => {
  res.json({ organization: toPublicOrg(requireOrg(req)) });
});

authRouter.patch("/org", requireAuth, validate({ body: orgUpdateSchema }), async (req, res) => {
  const org = requireOrg(req);
  const input = req.body as {
    name?: string;
    phone?: string;
    description?: string | null;
    logoUrl?: string | null;
  };

  const previousLogo = org.logoUrl;

  const updated = await prisma.organization.update({
    where: { id: org.id },
    data: {
      name: input.name,
      phone: input.phone,
      description: input.description === undefined ? undefined : input.description || null,
      logoUrl: input.logoUrl === undefined ? undefined : input.logoUrl || null,
    },
  });

  if (input.logoUrl !== undefined && previousLogo !== updated.logoUrl) {
    void deleteImage(previousLogo, org.id).catch(() => undefined);
  }

  res.json({ organization: toPublicOrg(updated) });
});
