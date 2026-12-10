import { createHash, randomBytes } from "node:crypto";
import type { Request, Response } from "express";
import { prisma } from "../db.js";
import { isProd } from "../env.js";

export const SESSION_COOKIE = "mela_session";
const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000;

const hashToken = (token: string) => createHash("sha256").update(token).digest("hex");

export async function startSession(organizationId: string, req: Request, res: Response) {
  const token = randomBytes(32).toString("base64url");

  // Cheap housekeeping: drop this organisation's expired sessions so the table
  // does not grow forever on a long-lived deployment.
  await prisma.session
    .deleteMany({ where: { organizationId, expiresAt: { lt: new Date() } } })
    .catch(() => undefined);

  await prisma.session.create({
    data: {
      tokenHash: hashToken(token),
      organizationId,
      expiresAt: new Date(Date.now() + SESSION_TTL_MS),
      userAgent: req.get("user-agent")?.slice(0, 255) ?? null,
    },
  });

  res.cookie(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: isProd,
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_TTL_MS,
  });
}

export function clearSessionCookie(res: Response) {
  res.clearCookie(SESSION_COOKIE, { path: "/" });
}

export async function loadSession(req: Request) {
  const token = req.cookies?.[SESSION_COOKIE];
  if (!token || typeof token !== "string") return null;

  const session = await prisma.session.findUnique({
    where: { tokenHash: hashToken(token) },
    include: { organization: true },
  });

  if (!session) return null;

  if (session.expiresAt < new Date() || !session.organization.isActive) {
    await prisma.session.delete({ where: { id: session.id } }).catch(() => undefined);
    return null;
  }

  return session;
}

export async function endSession(req: Request) {
  const token = req.cookies?.[SESSION_COOKIE];
  if (token) {
    await prisma.session
      .deleteMany({ where: { tokenHash: hashToken(token) } })
      .catch(() => undefined);
  }
}
