import type { RequestHandler } from "express";
import multer from "multer";
import { z } from "zod";
import AppError from "../../errors/AppError.js";
import { matchesHeader } from "../../middlewares/uploadImage.js";
import { submissionSchema } from "./request.validation.js";

const limit = 5 * 1024 * 1024;
// Only this authenticated submission route accepts category-keyed multipart files.
const parse = multer({
  storage: multer.memoryStorage(),
  limits: { fields: 1, fieldSize: 100 * 1024, files: 10, fileSize: limit + 1, parts: 12 },
  fileFilter(_req, file, done) {
    if (!/^photo_[0-9a-f]{24}$/.test(file.fieldname))
      return done(new AppError(400, "Invalid photo field."));
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.mimetype))
      return done(new AppError(415, "Choose JPEG, PNG or WebP."));
    done(null, true);
  },
}).any();
export const receivePhotos: RequestHandler = (req, res, next) => {
  if (!req.is("multipart/form-data")) return next();
  parse(req, res, (error) => {
    if (error instanceof AppError) return next(error);
    if (error instanceof multer.MulterError && error.code === "LIMIT_FILE_SIZE")
      return next(new AppError(413, "Use images up to 5 MiB."));
    if (error) return next(new AppError(400, "Check the form and upload up to 10 photos."));
    next();
  });
};
export function submission(body: unknown, files: Express.Multer.File[], multipart: boolean) {
  let data = body;
  if (multipart) {
    const { payload } = z.strictObject({ payload: z.string() }).parse(body);
    try {
      data = JSON.parse(payload);
    } catch {
      throw new AppError(400, "Invalid pickup form.");
    }
  }
  const input = submissionSchema.parse(data);
  const photos = new Map<string, Express.Multer.File>();
  for (const file of files) {
    const categoryId = file.fieldname.slice(6);
    if (photos.has(categoryId) || !input.draft.items.some((i) => i.categoryId === categoryId))
      throw new AppError(400, "Attach one photo per selected category.");
    if (file.size > limit) throw new AppError(413, "Use images up to 5 MiB.");
    if (!matchesHeader(file)) throw new AppError(415, "Photo contents do not match the file type.");
    photos.set(categoryId, file);
  }
  return { input, photos };
}
