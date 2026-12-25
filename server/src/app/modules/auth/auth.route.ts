import { Router } from "express";
import { toNodeHandler } from "better-auth/node";

import type { Auth } from "./auth.js";

// Create authentication router

export const authRouter = Router();

// Register Better Auth routes

export default function registerAuthRoutes(
  auth: Auth
): void {
  authRouter.all(
    "/api/auth/*splat",
    toNodeHandler(auth)
  );
}