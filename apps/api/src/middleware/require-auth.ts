import type { NextFunction, Request, RequestHandler, Response } from "express";
import type { ZodType } from "zod";
import { loadSession, clearSessionCookie } from "../lib/session.js";

export const requireAuth: RequestHandler = async (req, _res, next) => {
  try {
    const session = await loadSession(req);
    if (!session) {
      clearSessionCookie(_res);
      _res.status(401).json({ error: { message: "Please sign in to continue" } });
      return;
    }

    // Private JSON must not sit in a shared browser cache.
    _res.setHeader("Cache-Control", "no-store");
    req.organization = session.organization;
    next();
  } catch (error) {
    next(error);
  }
};

export const requireOrg = (req: Request) => {
  if (!req.organization) throw new Error("requireOrg used without requireAuth");
  return req.organization;
};

export function validate(schemas: { body?: ZodType; query?: ZodType }) {
  return (req: Request, res: Response, next: NextFunction) => {
    if (schemas.body) req.body = schemas.body.parse(req.body);
    if (schemas.query) res.locals.query = schemas.query.parse(req.query);
    next();
  };
}
