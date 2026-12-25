import { randomUUID } from "node:crypto";

import cloudinary from "../config/cloudinary.js";
import AppError from "../errors/AppError.js";

// Allowed Cloudinary folders

const folders = {
  category: "categories",
  customerProfile: "customer-profiles",
  operatorProfile: "operator-profiles",
  waste: "waste",
  collectionProof: "collection-proofs",
} as const;

// Allowed image purposes

export type ImagePurpose = keyof typeof folders;

// Uploaded image response interface

export interface UploadedImage {
  publicId: string;
  deliveryType: "upload" | "authenticated";
  url: string | null;
}

// Reusable Cloudinary upload function

async function uploadToCloudinary(
  buffer: Buffer,
  purpose: ImagePurpose
): Promise<UploadedImage> {
  // Validate image buffer

  if (!buffer?.length) {
    throw new AppError(
      400,
      "Please provide an image."
    );
  }

  // Validate image purpose

  if (!Object.hasOwn(folders, purpose)) {
    throw new AppError(
      400,
      "Invalid image purpose."
    );
  }

  // Determine image access type

  const deliveryType =
    purpose === "category"
      ? "upload"
      : "authenticated";

  // Determine Cloudinary folder

  const folder = "smart-waste/" + folders[purpose];

  return new Promise<UploadedImage>((resolve, reject) => {
    // Handle upload failure

    const fail = () => {
      reject(
        new AppError(
          502,
          "Image upload failed. Please try again."
        )
      );
    };

    try {
      // Create Cloudinary upload stream

      const stream = cloudinary.uploader.upload_stream(
        {
          resource_type: "image",

          type: deliveryType,

          public_id: folder + "/" + randomUUID(),

          asset_folder: folder,

          allowed_formats: [
            "jpg",
            "jpeg",
            "png",
            "webp",
          ],

          overwrite: false,
        },

        (error, result) => {
          // Handle unsuccessful upload

          if (
            error ||
            !result?.public_id ||
            !result.secure_url
          ) {
            return fail();
          }

          // Return uploaded image information

          resolve({
            publicId: result.public_id,

            deliveryType,

            url:
              deliveryType === "upload"
                ? result.secure_url
                : null,
          });
        }
      );

      // Handle stream errors

      stream.on("error", fail);

      // Upload image buffer

      stream.end(buffer);
    } catch {
      fail();
    }
  });
}

export default uploadToCloudinary;