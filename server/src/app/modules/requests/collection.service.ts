import { needsFeeReview, payable } from "./fee-policy.js";
import mongoose, { type ClientSession } from "mongoose";
import AppError from "../../errors/AppError.js";
import uploadToCloudinary from "../../utils/uploadToCloudinary.js";
import deleteFromCloudinary from "../../utils/deleteFromCloudinary.js";
import type { Principal } from "../access/access.service.js";
import { Notification, notify } from "../notifications/notification.service.js";
import { CollectionRequest } from "./request.model.js";
import { calculateCollection, type CollectionCommand } from "./collection.validation.js";

type State = {
  requestStatus: string;
  paymentStatus: string;
  collectionStartedAt?: Date | null | undefined;
  collectedAt?: Date | null | undefined;
  finalFeeMinor?: number | null | undefined;
  feeConfirmedAt?: Date | null | undefined;
};
export function collectionAction(row: State) {
  if (row.paymentStatus !== "UNPAID" || row.feeConfirmedAt) return;
  if (row.requestStatus === "SCHEDULED" && !row.collectedAt && row.finalFeeMinor == null)
    return row.collectionStartedAt ? "record" : "start";
  if (
    row.requestStatus === "COLLECTED" &&
    row.collectionStartedAt &&
    row.collectedAt &&
    row.finalFeeMinor != null &&
    payable(row.finalFeeMinor)
  )
    return "confirm";
}

const changed = () => new AppError(409, "This pickup changed. Refresh before continuing.");
const missing = () => new AppError(404, "Assigned pickup not found.");
const events = {
  start: { event: "Collection started", to: "SCHEDULED" },
  record: { event: "Waste collected", to: "COLLECTED" },
  confirm: { event: "Fee confirmed", to: "AWAITING_PAYMENT" },
} as const;
type Proof = { publicId: string; format: string };

async function discardUnused(proof: Proof) {
  try {
    // A commit response can be lost. Never delete an asset already referenced by a pickup.
    const saved = await CollectionRequest.exists({ "collectionProof.publicId": proof.publicId });
    if (!saved)
      await deleteFromCloudinary({ publicId: proof.publicId, deliveryType: "authenticated" });
  } catch {
    console.warn("Review unused authenticated collection proof assets.");
  }
}

export async function updateCollection(
  actor: Principal,
  id: string,
  input: CollectionCommand,
  file?: Express.Multer.File,
) {
  if (actor.role !== "OPERATOR")
    throw new AppError(403, "Only an assigned Operator can collect waste.");
  if (!/^[0-9a-f]{24}$/i.test(id)) throw missing();
  const scope = { _id: id, operatorId: actor.id };
  const { version, action } = input;
  async function current(session: ClientSession | null) {
    const row = await CollectionRequest.findOne(scope).session(session).lean();
    if (!row) throw missing();
    if (action === "confirm" && needsFeeReview(row) && row.requestStatus === "COLLECTED")
      throw new AppError(422, "This saved fee requires Admin review.");
    if (collectionAction(row) !== action || (row.decisionVersion ?? 0) !== version) throw changed();
    return row;
  }
  let proof: Proof | undefined;
  await Notification.init();
  if (file) {
    if (input.action !== "record") throw new AppError(400, "Unexpected file.");
    const row = await current(null);
    calculateCollection(row.items, input.items);
    // External uploads must not run again when MongoDB retries a transaction.
    const image = await uploadToCloudinary(file.buffer, "collectionProof");
    proof = {
      publicId: image.publicId,
      format: file.mimetype === "image/jpeg" ? "jpg" : file.mimetype.split("/")[1]!,
    };
  }
  try {
    return await mongoose.connection.transaction(async (session) => {
      const row = await current(session);
      const at = new Date();
      const { event, to } = events[action];
      const fields: Record<string, unknown> = { requestStatus: to };
      let fee = row.finalFeeMinor;
      if (input.action === "start") {
        // Validate before locking cancellation, without saving provisional measurements.
        calculateCollection(row.items, input.items);
        fields.collectionStartedAt = at;
        fields.collectionStartedBy = actor.id;
      } else if (input.action === "record") {
        const result = calculateCollection(row.items, input.items);
        fee = result.finalFeeMinor;
        result.lines.forEach((line, index) => {
          fields["items." + index + ".actualGrams"] = line.actualGrams;
          fields["items." + index + ".finalLineMinor"] = line.finalLineMinor;
        });
        fields.finalFeeMinor = fee;
        fields.collectedAt = at;
        fields.collectedBy = actor.id;
        if (input.notes) fields.collectionNotes = input.notes;
        if (proof) fields.collectionProof = proof;
      } else {
        fields.feeConfirmedAt = at;
        fields.feeConfirmedBy = actor.id;
      }
      const saved = await CollectionRequest.updateOne(
        {
          ...scope,
          requestStatus: row.requestStatus,
          paymentStatus: "UNPAID",
          decisionVersion: version === 0 ? { $in: [null, 0] } : version,
          collectionStartedAt: row.collectionStartedAt ?? null,
          collectedAt: row.collectedAt ?? null,
          finalFeeMinor: row.finalFeeMinor ?? null,
          feeConfirmedAt: null,
        },
        {
          $set: fields,
          $inc: { decisionVersion: 1 },
          $push: { history: { event, at, actorId: actor.id, from: row.requestStatus, to } },
        },
        { session, runValidators: true },
      );
      if (!saved.modifiedCount) throw changed();
      if (action !== "start" && fee != null) {
        const amount = Math.floor(fee / 100) + "." + String(fee % 100).padStart(2, "0");
        const message =
          action === "record"
            ? "Your waste was collected. View the recorded weights and calculated fee."
            : "Your final collection fee is ৳" + amount + ". Payment is pending.";
        await notify(session, row, "collection-" + action, [{ userId: row.customerId, message }]);
      }
      return { requestStatus: to, finalFeeMinor: fee, version: version + 1 };
    });
  } catch (error) {
    if (proof) await discardUnused(proof);
    throw error;
  }
}
