import path from "node:path";
import express from "express";
import helmet from "helmet";
import cookieParser from "cookie-parser";
import { ZodError } from "zod";
import { Prisma } from "@prisma/client";
import { AppError } from "./lib/errors";
import { isProd, env } from "./env";
import { authRouter } from "./modules/auth/routes";
import { dashboardRouter } from "./modules/dashboard/routes";
import { eventsRouter } from "./modules/events/routes";
import { publicRouter } from "./modules/public/routes";
import { uploadsRouter } from "./modules/uploads/routes";
import { requireAuth } from "./middleware/require-auth";

export function createApp() {
  const app = express();

  app.set("trust proxy", env.TRUST_PROXY);
  app.use(helmet());
  app.use(express.json({ limit: "1mb" }));
  app.use(cookieParser());

  app.get("/api/health", (_req, res) => {
    res.json({ ok: true });
  });

  app.use("/api/auth", authRouter);
  app.use("/api/dashboard", requireAuth, dashboardRouter);
  app.use("/api/events", requireAuth, eventsRouter);
  app.use("/api/public", publicRouter);
  app.use("/api/uploads/static", express.static(path.resolve(process.cwd(), "uploads")));
  app.use("/api/uploads", uploadsRouter);

  app.use((_req, res) => {
    res.status(404).json({ error: { message: "Not found" } });
  });

  app.use(
    (err: unknown, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
      if (err instanceof ZodError) {
        const fields: Record<string, string> = {};
        for (const issue of err.issues) {
          const key = issue.path.join(".");
          if (!fields[key]) fields[key] = issue.message;
        }
        res
          .status(400)
          .json({ error: { message: "Please check the highlighted fields.", fields } });
        return;
      }

      if (err instanceof AppError) {
        res.status(err.status).json({ error: { message: err.message, fields: err.fields } });
        return;
      }

      if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002") {
        res.status(409).json({ error: { message: "That value is already taken." } });
        return;
      }

      // express.json() throws this for truncated or invalid JSON bodies.
      if (err instanceof SyntaxError && "body" in err) {
        res.status(400).json({ error: { message: "The request body is not valid JSON." } });
        return;
      }

      // body-parser signals a payload over the 1 MB json limit with this type.
      if (typeof err === "object" && err !== null && (err as { type?: string }).type === "entity.too.large") {
        res.status(413).json({ error: { message: "That request is too large." } });
        return;
      }

      console.error(err);
      res.status(500).json({
        error: { message: isProd ? "Something went wrong." : String(err) },
      });
    },
  );

  return app;
}
