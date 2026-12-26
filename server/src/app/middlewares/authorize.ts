import type { RequestHandler, Response } from "express";
import type { Auth, UserRole } from "../modules/auth/auth.js";
import { identify, unauthenticated, type Principal } from "../modules/access/access.service.js";
import AppError from "../errors/AppError.js";

export function authenticate(auth: Auth): RequestHandler {
  return async (req, res, next) => {
    res.set("Cache-Control", "private, no-store");
    const match = /^Bearer ([A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+)$/i
      .exec(req.headers.authorization ?? "");
    const headerCount = req.rawHeaders.filter(
      (name, i) => i % 2 === 0 && name.toLowerCase() === "authorization"
    ).length;
    try {
      if (!match?.[1] || headerCount !== 1) throw unauthenticated();
      res.locals.principal = await identify(auth, match[1]);
    } catch (error) {
      if (error instanceof AppError && error.statusCode === 401) {
        res.set("WWW-Authenticate", "Bearer");
      }
      throw error;
    }
    next();
  };
}

export function principal(res: Response): Principal {
  if (!res.locals.principal) throw unauthenticated();
  return res.locals.principal as Principal;
}

export function allowRoles(...roles: UserRole[]): RequestHandler {
  return (_req, res, next) => {
    if (!roles.includes(principal(res).role)) {
      throw new AppError(403, "You do not have access to this page.");
    }
    next();
  };
}
