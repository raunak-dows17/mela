import express from "express";
import helmet from "helmet";
import cookieParser from "cookie-parser";
import { ZodError } from "zod";
import { AppError } from "./lib/errors";
import { isProd } from "./env";
import { authRouter } from "./modules/auth/routes";

export function createApp() {
  const app = express();

  app.set("trust proxy", 1);
  app.use(helmet());
  app.use(express.json({ limit: "1mb" }));
  app.use(cookieParser());

  app.get("/api/health", (_req, res) => {
    res.json({ ok: true });
  });

  app.use("/api/auth", authRouter);

  app.use((_req, res) => {
    res.status(404).json({ error: { message: "Not found" } });
  });

  app.use((err: unknown, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
    if (err instanceof ZodError) {
      const fields: Record<string, string> = {};
      for (const issue of err.issues) {
        const key = issue.path.join(".");
        if (!fields[key]) fields[key] = issue.message;
      }
      res.status(400).json({ error: { message: "Please check the highlighted fields.", fields } });
      return;
    }

    if (err instanceof AppError) {
      res.status(err.status).json({ error: { message: err.message, fields: err.fields } });
      return;
    }

    console.error(err);
    res.status(500).json({
      error: { message: isProd ? "Something went wrong." : String(err) },
    });
  });

  return app;
}
