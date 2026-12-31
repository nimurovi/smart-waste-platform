import express, { type Application } from "express";
import cors from "cors";
import { ensureReady } from "./app/bootstrap.js";

import config from "./app/config/index.js";

import { authRouter } from "./app/modules/auth/auth.route.js";

import router from "./app/routes/index.js";

import globalErrorHandler from "./app/middlewares/globalErrorHandler.js";

import notFound from "./app/middlewares/notFound.js";

// Initialize Express application

const app: Application = express();

// CORS configuration

app.use(
  cors({
    origin: config.clientUrl,
    credentials: true,
  })
);

// A hosted request can enter through the app export without running the CLI.
// Existing offline suites attach their own isolated routers in test mode.
if (process.env.VERCEL === "1" || config.nodeEnv === "production") {
  app.use(async (_req, res, next) => {
    try {
      await ensureReady();
    } catch (error) {
      console.error("API startup failed", error instanceof Error ? error.name : "Error");
      res.set("Cache-Control", "no-store");
      res.status(503).json({
        success: false,
        message: "Service temporarily unavailable. Please try again.",
      });
      return;
    }
    next();
  });
}

// Better Auth routes
// Must be registered before body parsers

app.use(authRouter);

// Body parsers

app.use(express.json());

app.use(
  express.urlencoded({
    extended: true,
  })
);

// Application routes

app.use("/api/v1", router);

// Root API

app.get("/", (_req, res) => {
  res.status(200).json({
    success: true,
    message:
      "Smart Waste Collection & Recycling Platform API is running!",
  });
});

// Not-found middleware

app.use(notFound);

// Global error handling middleware

app.use(globalErrorHandler);

export default app;
