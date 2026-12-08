import type { RequestHandler } from "express";
import type { ZodType } from "zod";
import { loadSession, clearSessionCookie } from "../lib/session.js";

export const requireAuth: RequestHandler = async (req, res, next) => {
  try {
    const session = await loadSession(req);
    if (!session) {
      clearSessionCookie(res);
      res.status(401).json({ error: { message: "Please sign in to continue" } });
      return;
    }

    req.organization = session.organization;
    next();
  } catch (error) {
    next(error);
  }
};

export const requireOrg = (req: Express.Request) => {
  if (!req.organization) throw new Error("requireOrg used without requireAuth");
  return req.organization;
};

export function validate(schemas: { body?: ZodType; query?: ZodType }) {
  return (req: Express.Request, res: Express.Response, next: Express.NextFunction) => {
    if (schemas.body) req.body = schemas.body.parse(req.body);
    if (schemas.query) res.locals.query = schemas.query.parse(req.query);
    next();
  };
}
