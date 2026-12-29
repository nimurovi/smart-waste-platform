import { randomUUID } from "node:crypto";
import { Types } from "mongoose";
import { z } from "zod";
import cloudinary from "../../config/cloudinary.js";
import AppError from "../../errors/AppError.js";
import deleteFromCloudinary from "../../utils/deleteFromCloudinary.js";
import uploadToCloudinary from "../../utils/uploadToCloudinary.js";
import { authDatabase, type Principal } from "./access.service.js";

const assetId = z
  .string()
  .regex(
    /^smart-waste\/customer-profiles\/[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/,
  );
function owner(actor: Principal) {
  if (actor.role !== "CUSTOMER") throw new AppError(403, "Customer access required.");
  return {
    _id: new Types.ObjectId(actor.id),
    isActive: true,
    role: "CUSTOMER",
    ...(actor.photoVersion
      ? { "customerPhoto.version": actor.photoVersion }
      : { customerPhoto: { $exists: false } }),
  };
}

async function discard(publicId: unknown) {
  const parsed = assetId.safeParse(publicId);
  if (!parsed.success) return false;
  try {
    await deleteFromCloudinary({ publicId: parsed.data, deliveryType: "authenticated" });
    return true;
  } catch {
    console.warn("Customer photo cleanup failed. Review unused customer profile assets.");
    return false;
  }
}

export async function changeCustomerPhoto(actor: Principal, file?: Express.Multer.File) {
  const filter = owner(actor);
  const users = authDatabase().collection("user");
  if (!file && !actor.photoVersion) throw new AppError(404, "No photo to remove.");
  const upload = file ? await uploadToCloudinary(file.buffer, "customerProfile") : null;
  if (
    upload &&
    (!assetId.safeParse(upload.publicId).success || upload.deliveryType !== "authenticated")
  )
    throw new AppError(502, "The photo could not be saved.");

  const photo = upload ? { publicId: upload.publicId, version: randomUUID() } : null;
  const updatedAt = new Date();
  // Compare and swap. Only the winner may clean up the previous asset.
  let previous;
  try {
    previous = await users.findOneAndUpdate(
      filter,
      photo
        ? { $set: { customerPhoto: photo, updatedAt } }
        : { $unset: { customerPhoto: "" }, $set: { updatedAt } },
      { projection: { customerPhoto: 1 }, returnDocument: "before" },
    );
  } catch (error) {
    // A lost acknowledgement may hide a successful write. Never delete a possibly live photo.
    if (photo) {
      const current = await users
        .findOne({ _id: filter._id }, { projection: { customerPhoto: 1 } })
        .catch(() => undefined);
      if (current !== undefined && current?.customerPhoto?.publicId !== photo.publicId) {
        await discard(photo.publicId);
      } else {
        console.warn("Check customer photo storage after an uncertain update.");
      }
    }
    throw error;
  }
  if (!previous) {
    if (photo) await discard(photo.publicId);
    throw new AppError(409, "Your profile changed. Refresh and try again.");
  }
  const oldId = previous.customerPhoto?.publicId;
  const cleanupPending = Boolean(oldId && oldId !== photo?.publicId && !(await discard(oldId)));
  return { photoVersion: photo?.version ?? null, cleanupPending };
}

// The browser receives only a small JPEG. Signed Cloudinary URLs stay on the server.
export async function readCustomerPhoto(actor: Principal) {
  const filter = owner(actor);
  if (!actor.photoVersion) throw new AppError(404, "No photo available.");
  const row = await authDatabase()
    .collection("user")
    .findOne(filter, { projection: { customerPhoto: 1 } });
  const id = assetId.safeParse(row?.customerPhoto?.publicId);
  if (!id.success) throw new AppError(404, "No photo available.");
  try {
    const url = new URL(
      cloudinary.url(id.data, {
        secure: true,
        sign_url: true,
        type: "authenticated",
        resource_type: "image",
        width: 256,
        height: 256,
        crop: "fill",
        format: "jpg",
        quality: 85,
      }),
    );
    if (url.origin !== "https://res.cloudinary.com") throw new Error();
    const result = await fetch(url, { redirect: "error", signal: AbortSignal.timeout(10000) });
    if (
      !result.ok ||
      result.headers.get("content-type")?.split(";")[0] !== "image/jpeg" ||
      !result.body
    )
      throw new Error();
    const chunks: Buffer[] = [];
    let size = 0;
    for await (const part of result.body) {
      size += part.byteLength;
      if (size > 1024 * 1024) throw new Error();
      chunks.push(Buffer.from(part));
    }
    const jpeg = Buffer.concat(chunks);
    if (jpeg[0] !== 0xff || jpeg[1] !== 0xd8 || jpeg[2] !== 0xff) throw new Error();
    return jpeg;
  } catch {
    throw new AppError(502, "Photo unavailable. Please try again.");
  }
}
