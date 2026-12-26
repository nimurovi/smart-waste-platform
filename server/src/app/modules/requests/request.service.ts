import { Notification, notify, notifyAdmins } from "../notifications/notification.service.js";
import { createHash, randomBytes } from "node:crypto";
import mongoose, { Types, type ClientSession } from "mongoose";
import AppError from "../../errors/AppError.js";
import uploadToCloudinary from "../../utils/uploadToCloudinary.js";
import deleteFromCloudinary from "../../utils/deleteFromCloudinary.js";
import type { Principal } from "../access/access.service.js";
import { AuthHelper } from "../auth/auth.helper.js";
import { catalogs } from "../catalog/catalog.model.js";
import { available } from "../catalog/catalog.service.js";
import { CollectionRequest } from "./request.model.js";
import {
  checkSlot,
  grams,
  lineFee,
  localClock,
  slots,
  type Draft,
  type Submission,
} from "./request.validation.js";

const digest = (data: unknown) => createHash("sha256").update(JSON.stringify(data)).digest("hex");
const changed = () =>
  new AppError(409, "Pickup details or prices changed. Review your request again.");
export async function choices() {
  const [categories, areas] = await Promise.all([available("categories"), available("areas")]);
  return { categories, areas, slots, ...localClock() };
}
async function estimate(actor: Principal, draft: Draft, session?: ClientSession) {
  if (!AuthHelper.hasValidPhone(actor.phone))
    throw new AppError(422, "Add a valid phone number to your profile first.");
  const preferredSlotLabel = checkSlot(draft.pickup);
  const area = await catalogs.areas
    .findOne({ _id: draft.pickup.areaId, active: true })
    .session(session ?? null)
    .lean();
  if (!area) throw new AppError(422, "This area is unavailable. Choose another area.");
  const materials = await catalogs.categories
    .find({ _id: { $in: draft.items.map((i) => i.categoryId) }, active: true })
    .session(session ?? null)
    .lean();
  const items = draft.items.map((input) => {
    const entry = materials.find((m) => m._id.toHexString() === input.categoryId);
    if (
      !entry ||
      entry.pricePerKgMinor === undefined ||
      !Number.isSafeInteger(entry.pricePerKgMinor) ||
      entry.pricePerKgMinor < 0
    )
      throw new AppError(422, "A material is unavailable. Check your selection.");
    const estimatedGrams = grams(input.estimatedKg);
    return {
      categoryId: entry._id,
      categoryName: entry.name,
      description: entry.description,
      imageUrl: entry.image?.url,
      acceptedExamples: entry.acceptedExamples,
      savedUnitPriceMinor: entry.pricePerKgMinor,
      estimatedGrams,
      estimatedLineMinor: lineFee(estimatedGrams, entry.pricePerKgMinor),
      note: input.note || undefined,
    };
  });
  const estimatedFeeMinor = items.reduce((total, i) => total + i.estimatedLineMinor, 0);
  if (!Number.isSafeInteger(estimatedFeeMinor))
    throw new AppError(422, "This total is too large. Split your request.");
  const customerSnapshot = { name: actor.name, email: actor.email, phone: actor.phone };
  const pickup = {
    ...draft.pickup,
    areaId: area._id,
    areaName: area.name,
    cityOrDistrict: area.cityOrDistrict,
    preferredSlotLabel,
  };
  const summary = { items, estimatedFeeMinor, customerSnapshot, pickup, currency: "BDT" };
  return { ...summary, review: digest([actor.id, summary]) };
}
export async function review(actor: Principal, draft: Draft) {
  return estimate(actor, draft);
}
type Photo = { publicId: string; format: string };
async function cleanup(photos: Map<string, Photo>) {
  for (const { publicId } of photos.values()) {
    try {
      await deleteFromCloudinary({ publicId, deliveryType: "authenticated" });
    } catch {
      console.warn("Waste photo cleanup failed. Review authenticated waste assets.");
    }
  }
}
type Receipt = { _id: Types.ObjectId; requestNumber: string; estimatedFeeMinor: number };
function receipt(row: Receipt, repeated = false) {
  return {
    id: row._id.toHexString(),
    requestNumber: row.requestNumber,
    estimatedFeeMinor: row.estimatedFeeMinor,
    repeated,
  };
}
export async function submit(
  actor: Principal,
  input: Submission,
  files: Map<string, Express.Multer.File>,
) {
  const { draft, submissionId } = input;
  const key = { customerId: actor.id, submissionId };
  const submissionDigest = digest([
    input,
    draft.items.map((i) => {
      const file = files.get(i.categoryId);
      return file ? createHash("sha256").update(file.buffer).digest("hex") : null;
    }),
  ]);
  await Promise.all([CollectionRequest.init(), Notification.init()]);
  const existing = () => CollectionRequest.findOne(key).lean();
  const replay = (row: Receipt & { submissionDigest?: string | null }) => {
    if (row.submissionDigest !== submissionDigest)
      throw new AppError(
        409,
        "A different request already used this submission. Check My requests.",
      );
    return receipt(row, true);
  };
  const previous = await existing();
  if (previous) return replay(previous);
  if ((await estimate(actor, draft)).review !== input.review) throw changed();
  const uploaded = new Map<string, Photo>();
  try {
    for (const [id, file] of files) {
      const photo = await uploadToCloudinary(file.buffer, "waste");
      uploaded.set(id, {
        publicId: photo.publicId,
        format: file.mimetype === "image/jpeg" ? "jpg" : file.mimetype.split("/")[1]!,
      });
    }
  } catch (error) {
    await cleanup(uploaded);
    throw error;
  }
  const _id = new Types.ObjectId();
  try {
    return await mongoose.connection.transaction(async (session) => {
      const { review: current, ...summary } = await estimate(actor, draft, session);
      if (current !== input.review) throw changed();
      // Write the referenced documents in this transaction so a concurrent edit,
      // deactivation or deletion forces a retry against the latest catalog.
      const area = await catalogs.areas.collection.updateOne(
        { _id: summary.pickup.areaId, active: true },
        { $inc: { pickupUses: 1 } },
        { session },
      );
      const materials = await catalogs.categories.collection.updateMany(
        { _id: { $in: summary.items.map((i) => i.categoryId) }, active: true },
        { $inc: { pickupUses: 1 } },
        { session },
      );
      if (!area.matchedCount || materials.matchedCount !== summary.items.length) throw changed();
      const record = new CollectionRequest({
        ...key,
        ...summary,
        _id,
        submissionDigest,
        requestNumber: "SW-" + randomBytes(8).toString("hex").toUpperCase(),
        items: summary.items.map((i) => ({
          ...i,
          wasteImage: uploaded.get(i.categoryId.toHexString()),
        })),
        history: [{ event: "Submitted", actorId: actor.id, at: new Date(), to: "REQUESTED" }],
      });
      await record.save({ session });
      await notifyAdmins(session, record, "submitted", "A new pickup is ready for review.");
      return receipt(record);
    });
  } catch (error) {
    // Check the committed record before cleaning up an ambiguous write or a racing retry.
    const saved = await existing();
    if (saved?._id.equals(_id)) return receipt(saved);
    await cleanup(uploaded);
    if (saved) return replay(saved);
    throw error;
  }
}
export const cancellable = ["REQUESTED", "APPROVED", "SCHEDULED"];
export async function cancel(actor: Principal, id: string) {
  const missing = () => new AppError(404, "Collection request not found.");
  if (!/^[a-f\d]{24}$/i.test(id)) throw missing();
  const filter = { _id: id, customerId: actor.id };
  await Notification.init();
  return mongoose.connection.transaction(async (session) => {
    const row = await CollectionRequest.findOne(filter).session(session).lean();
    if (!row) throw missing();
    const at = new Date();
    const result =
      cancellable.includes(row.requestStatus) &&
      (await CollectionRequest.updateOne(
        {
          ...filter,
          requestStatus: row.requestStatus,
          collectionStartedAt: null,
          collectedAt: null,
        },
        {
          $set: { requestStatus: "CANCELLED", cancelledAt: at },
          $inc: { decisionVersion: 1 },
          $push: {
            history: {
              actorId: actor.id,
              at,
              event: "Cancelled",
              from: row.requestStatus,
              to: "CANCELLED",
              previousOperatorId: row.operatorId,
            },
          },
          $unset: { operatorId: 1 },
        },
        { session },
      ));
    if (!result || !result.modifiedCount)
      throw new AppError(409, "The collection changed or has started. Refresh the request.");
    const message = "The Customer cancelled this pickup.";
    if (row.operatorId)
      await notify(session, row, "cancelled", [{ userId: row.operatorId, message }]);
    await notifyAdmins(session, row, "cancelled", message);
    return { requestStatus: "CANCELLED" };
  });
}
