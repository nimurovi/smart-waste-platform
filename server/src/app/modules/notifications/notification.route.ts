import { Router } from "express";
import { z } from "zod";
import { principal } from "../../middlewares/authorize.js";
import sendResponse from "../../utils/sendResponse.js";
import { baseQuerySchema } from "../../validations/query.validation.js";
import AppError from "../../errors/AppError.js";
import { Notification } from "./notification.service.js";

export const notificationRoutes = Router();
const paging = baseQuerySchema.pick({ page: true, limit: true });
notificationRoutes.get("/", async (req, res) => {
  const { page, limit } = paging.parse(req.query);
  const filter = { userId: principal(res).id };
  const [items, total, unread] = await Promise.all([
    Notification.find(filter, {
      requestId: 1,
      requestNumber: 1,
      message: 1,
      createdAt: 1,
      readAt: 1,
    })
      .sort({ createdAt: -1, _id: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),
    Notification.countDocuments(filter),
    Notification.countDocuments({ ...filter, readAt: null }),
  ]);
  sendResponse(res, {
    statusCode: 200,
    message: "Your notifications",
    data: { items, unread },
    meta: { page, limit, total, totalPages: Math.ceil(total / limit) },
  });
});
notificationRoutes.patch("/:id/read", async (req, res) => {
  const id = z
    .string()
    .regex(/^[a-f0-9]{24}$/)
    .parse(req.params.id);
  z.strictObject({}).parse(req.body ?? {});
  const filter = { _id: id, userId: principal(res).id };
  const result = await Notification.updateOne(
    { ...filter, readAt: null },
    { $set: { readAt: new Date() } },
  );
  if (!result.matchedCount && !(await Notification.exists(filter)))
    throw new AppError(404, "Notification not found.");
  sendResponse(res, { statusCode: 200, message: "Notification read", data: null });
});
