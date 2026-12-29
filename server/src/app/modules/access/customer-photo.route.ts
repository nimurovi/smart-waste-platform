import { Router } from "express";
import { z } from "zod";
import AppError from "../../errors/AppError.js";
import { principal } from "../../middlewares/authorize.js";
import uploadImage from "../../middlewares/uploadImage.js";
import sendResponse from "../../utils/sendResponse.js";
import { changeCustomerPhoto, readCustomerPhoto } from "./customer-photo.service.js";

export const customerPhotoRoutes = Router();
const query = z.strictObject({
  version: z.union([z.uuidv4(), z.string().regex(/^[a-f0-9]{24}$/)]),
});
const empty = z.strictObject({});

// The first upload uses the displayed account's ID as its precondition.
// It never selects the account. Subsequent changes use the displayed photo version.
customerPhotoRoutes.use((req, res, next) => {
  const actor = principal(res);
  const { version } = query.parse(req.query);
  if (version !== (actor.photoVersion ?? actor.id)) {
    throw new AppError(409, "Your profile changed. Refresh and try again.");
  }
  next();
});

customerPhotoRoutes.get("/", async (_req, res) => {
  const jpeg = await readCustomerPhoto(principal(res));
  res.set("X-Content-Type-Options", "nosniff").type("image/jpeg").send(jpeg);
});

customerPhotoRoutes.put("/", uploadImage({ required: true }), async (req, res) => {
  empty.parse(req.body);
  if (!req.file) throw new AppError(400, "Choose a photo.");
  const data = await changeCustomerPhoto(principal(res), req.file);
  sendResponse(res, { statusCode: 200, message: "Photo saved", data });
});

customerPhotoRoutes.delete("/", async (req, res) => {
  if (req.is("multipart/form-data")) throw new AppError(400, "Do not attach a file.");
  empty.parse(req.body ?? {});
  const data = await changeCustomerPhoto(principal(res));
  sendResponse(res, { statusCode: 200, message: "Photo removed", data });
});
