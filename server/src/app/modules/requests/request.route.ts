import { Router } from "express";
import { z } from "zod";
import { allowRoles, principal } from "../../middlewares/authorize.js";
import sendResponse from "../../utils/sendResponse.js";
import { receivePhotos, submission } from "./request.upload.js";
import { draftSchema } from "./request.validation.js";
import { choices, review, submit, cancel } from "./request.service.js";

export const pickupRoutes = Router();
const customer = allowRoles("CUSTOMER");
pickupRoutes.get("/options", customer, async (_req, res) => {
  sendResponse(res, { statusCode: 200, message: "Pickup options", data: await choices() });
});
pickupRoutes.post("/estimate", customer, async (req, res) => {
  const data = await review(principal(res), draftSchema.parse(req.body));
  sendResponse(res, { statusCode: 200, message: "Review pickup", data });
});
pickupRoutes.post("/", customer, receivePhotos, async (req, res) => {
  const { input, photos } = submission(
    req.body,
    Array.isArray(req.files) ? req.files : [],
    !!req.is("multipart/form-data"),
  );
  const data = await submit(principal(res), input, photos);
  sendResponse(res, { statusCode: data.repeated ? 200 : 201, message: "Pickup requested", data });
});
pickupRoutes.patch("/:id/cancel", customer, async (req, res) => {
  z.strictObject({}).parse(req.body ?? {});
  const data = await cancel(principal(res), String(req.params.id));
  sendResponse(res, { statusCode: 200, message: "Pickup cancelled", data });
});
