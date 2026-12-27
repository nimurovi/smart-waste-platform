import { Router } from "express";
import { principal } from "../../middlewares/authorize.js";
import AppError from "../../errors/AppError.js";
import sendResponse from "../../utils/sendResponse.js";
import { chatInput, replyTo } from "./assistant.service.js";

// One process serves local development. Use a shared limiter across replicas in production.
const windows = new Map<string, { until: number; count: number }>();
const busy = new Set<string>();
const interval = 60000;
function reserve(id: string) {
  const now = Date.now();
  for (const [user, bucket] of windows) if (bucket.until <= now) windows.delete(user);
  const bucket = windows.get(id) ?? { until: now + interval, count: 0 };
  if (busy.has(id) || bucket.count >= 12)
    throw new AppError(429, "Please wait before asking again.");
  bucket.count++;
  windows.set(id, bucket);
  busy.add(id);
}
export const assistantRoutes = Router();
assistantRoutes.post("/chat", async (req, res) => {
  const input = chatInput.parse(req.body);
  const id = principal(res).id;
  reserve(id);
  try {
    const data = await replyTo(input);
    sendResponse(res, { statusCode: 200, message: "EcoBot reply", data });
  } finally {
    busy.delete(id);
  }
});
