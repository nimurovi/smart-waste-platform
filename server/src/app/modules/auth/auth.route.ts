import { Router } from "express";
import { toNodeHandler } from "better-auth/node";

import type { Auth } from "./auth.js";

// Create authentication router

export const authRouter = Router();

// Register Better Auth routes

export default function registerAuthRoutes(
  auth: Auth
): void {
  authRouter.use("/api/auth", (_req, res, next) => {
    res.setHeader("Cache-Control", "private, no-store");
    next();
  });

  authRouter.all(
    "/api/auth/*splat",
    toNodeHandler(auth)
  );
}