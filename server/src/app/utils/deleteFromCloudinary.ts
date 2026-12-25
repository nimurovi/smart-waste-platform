import cloudinary from "../config/cloudinary.js";
import AppError from "../errors/AppError.js";

import type { UploadedImage } from "./uploadToCloudinary.js";

// Required image information for deletion

type ImageReference = Pick<
  UploadedImage,
  "publicId" | "deliveryType"
>;

// Allowed protected image folders

const protectedFolders = new Set([
  "customer-profiles",
  "operator-profiles",
  "waste",
  "collection-proofs",
]);

// UUID validation pattern

const uuidPattern =
  /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

// Validate image reference before deletion

function isValidReference(
  image: ImageReference
): boolean {
  if (typeof image?.publicId !== "string") {
    return false;
  }

  const parts = image.publicId.split("/");

  const [root, folder, id] = parts;

  // Validate project folder and image ID

  if (
    parts.length !== 3 ||
    root !== "smart-waste" ||
    !folder ||
    !id ||
    !uuidPattern.test(id)
  ) {
    return false;
  }

  // Validate public category images

  if (folder === "categories") {
    return image.deliveryType === "upload";
  }

  // Validate protected images

  return (
    protectedFolders.has(folder) &&
    image.deliveryType === "authenticated"
  );
}

// Reusable Cloudinary image deletion function

async function deleteFromCloudinary(
  image: ImageReference
): Promise<"deleted" | "not_found"> {
  // Validate image information

  if (!isValidReference(image)) {
    throw new AppError(
      400,
      "Invalid image reference."
    );
  }

  let response: {
    result?: string;
  } | null;

  try {
    // Delete image from Cloudinary

    response = await cloudinary.uploader.destroy(
      image.publicId,
      {
        resource_type: "image",
        type: image.deliveryType,
        invalidate: true,
      }
    );
  } catch {
    throw new AppError(
      502,
      "Could not delete the image from Cloudinary."
    );
  }

  // Successfully deleted

  if (response?.result === "ok") {
    return "deleted";
  }

  // Image already missing

  if (response?.result === "not found") {
    return "not_found";
  }

  // Handle unexpected response

  throw new AppError(
    502,
    "Unexpected response from Cloudinary."
  );
}

export default deleteFromCloudinary;