import type { RequestHandler } from "express";
import multer from "multer";

import AppError from "../errors/AppError.js";

// Maximum image size: 5 MiB

const maxBytes = 5 * 1024 * 1024;

// Multer configuration

const receiveImage = multer({
  storage: multer.memoryStorage(),

  limits: {
    fileSize: maxBytes + 1,
    files: 1,
    fields: 30,
    fieldSize: 64 * 1024,
  },

  // Validate image MIME type

  fileFilter(_req, file, callback) {
    const allowedTypes = [
      "image/jpeg",
      "image/png",
      "image/webp",
    ];

    if (!allowedTypes.includes(file.mimetype)) {
      return callback(
        new AppError(
          415,
          "Please upload a JPEG, PNG or WebP image."
        )
      );
    }

    callback(null, true);
  },
}).single("image");

// Validate image file signature

export function matchesHeader(
  file: Express.Multer.File
): boolean {
  const bytes = file.buffer;

  if (bytes.length < 12) {
    return false;
  }

  switch (file.mimetype) {
    case "image/jpeg":
      return (
        bytes.subarray(0, 3).toString("hex") ===
        "ffd8ff"
      );

    case "image/png":
      return (
        bytes.subarray(0, 8).toString("hex") ===
        "89504e470d0a1a0a"
      );

    case "image/webp":
      return (
        bytes.toString("latin1", 0, 4) === "RIFF" &&
        bytes.toString("latin1", 8, 12) === "WEBP"
      );

    default:
      return false;
  }
}

// Reusable image upload middleware

function uploadImage(
  { required = false } = {}
): RequestHandler {
  return (req, res, next) => {
    receiveImage(req, res, (error: unknown) => {
      // Handle Multer errors

      if (error instanceof multer.MulterError) {
        if (error.code === "LIMIT_FILE_SIZE") {
          return next(
            new AppError(
              413,
              "Image must be 5 MiB or smaller."
            )
          );
        }

        return next(
          new AppError(
            400,
            "Check the form fields and send at most one file named image."
          )
        );
      }

      // Forward other errors

      if (error) {
        return next(error);
      }

      // Handle missing image

      if (!req.file) {
        if (required) {
          return next(
            new AppError(
              400,
              "An image is required."
            )
          );
        }

        return next();
      }

      // Validate exact file size

      if (req.file.size > maxBytes) {
        return next(
          new AppError(
            413,
            "Image must be 5 MiB or smaller."
          )
        );
      }

      // Validate actual file signature

      if (!matchesHeader(req.file)) {
        return next(
          new AppError(
            415,
            "Image content does not match its file type."
          )
        );
      }

      next();
    });
  };
}

export default uploadImage;