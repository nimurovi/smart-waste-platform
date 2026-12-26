import mongoose, { Types } from "mongoose";
import { z } from "zod";
import AppError from "../../errors/AppError.js";
import { authDatabase, type Principal } from "../access/access.service.js";
import { Notification, notify } from "../notifications/notification.service.js";
import { CollectionRequest } from "./request.model.js";
import { cancellable } from "./request.service.js";

const version = z.number().int().nonnegative();
const operatorId = z.string().regex(/^[0-9a-f]{24}$/);
export const decisionSchema = z.discriminatedUnion("action", [
  z.strictObject({ action: z.literal("approve"), version, operatorId }),
  z.strictObject({ action: z.literal("reassign"), version, operatorId }),
  z.strictObject({
    action: z.literal("reject"),
    version,
    reason: z.string().trim().min(1).max(600),
  }),
  z.strictObject({ action: z.literal("cancel"), version }),
]);
export async function activeOperators() {
  const rows = await authDatabase()
    .collection("user")
    .find({ role: "OPERATOR", isActive: true }, { projection: { name: 1, email: 1 } })
    .sort({ name: 1, _id: 1 })
    .toArray();
  return rows.map((row) => ({ id: row._id.toHexString(), name: row.name, email: row.email }));
}

const conflict = () =>
  new AppError(409, "The pickup changed or collection has started. Refresh the request.");
export async function decide(actor: Principal, id: string, input: z.infer<typeof decisionSchema>) {
  if (actor.role !== "ADMIN") throw new AppError(403, "Only Admins can review requests.");
  const missing = () => new AppError(404, "Collection request not found.");
  if (!/^[0-9a-f]{24}$/i.test(id)) throw missing();
  await Notification.init();
  const { action, version } = input;
  return mongoose.connection.transaction(async (session) => {
    const row = await CollectionRequest.findById(id).session(session).lean();
    if (!row) throw missing();
    const from = row.requestStatus;
    if (
      !cancellable.includes(from) ||
      row.collectionStartedAt ||
      row.collectedAt ||
      (row.decisionVersion ?? 0) !== version ||
      row.paymentStatus !== "UNPAID"
    )
      throw conflict();
    const at = new Date();
    const previous = row.operatorId;
    const recipients: { userId: string; message: string }[] = [];
    const to =
      action === "approve"
        ? "APPROVED"
        : action === "reject"
          ? "REJECTED"
          : action === "cancel"
            ? "CANCELLED"
            : from;
    const event = {
      approve: "Approved",
      reject: "Rejected",
      cancel: "Cancelled",
      reassign: "Reassigned",
    }[action];
    const next = "operatorId" in input ? input.operatorId : undefined;
    if (next) {
      if (
        action === "approve"
          ? from !== "REQUESTED" || !!previous
          : from === "REQUESTED" || !previous
      )
        throw conflict();
      if (next === previous) throw new AppError(422, "Choose a different Operator.");
      // Write the account in the transaction to serialize with deactivation and removal.
      const lock = await authDatabase()
        .collection("user")
        .updateOne(
          { _id: new Types.ObjectId(next), role: "OPERATOR", isActive: true },
          { $inc: { assignmentRevision: 1 } },
          { session },
        );
      if (!lock.matchedCount) throw new AppError(422, "Select an active Operator.");
      recipients.push({ userId: next, message: "This pickup has been assigned to you." });
    }
    if (previous)
      recipients.push({
        userId: previous,
        message:
          action === "reassign"
            ? "This pickup has been reassigned. You no longer handle it."
            : "This pickup has been closed. No collection is needed.",
      });
    const message =
      action === "approve"
        ? "Your pickup was approved and an Operator was assigned."
        : action === "reassign"
          ? "A different Operator has been assigned to your pickup."
          : input.action === "reject"
            ? "Pickup rejected. " + input.reason
            : "An Admin cancelled your pickup.";
    recipients.push({ userId: row.customerId, message });
    // Step 23 records have no version until their first decision.
    const result = await CollectionRequest.updateOne(
      {
        _id: row._id,
        requestStatus: from,
        paymentStatus: "UNPAID",
        collectionStartedAt: null,
        collectedAt: null,
        decisionVersion: version === 0 ? { $in: [null, 0] } : version,
      },
      {
        $set: {
          requestStatus: to,
          ...(next ? { operatorId: next, assignedAt: at } : {}),
          ...(action === "approve" ? { approvedBy: actor.id, approvedAt: at } : {}),
          ...(input.action === "reject" ? { rejectionReason: input.reason, rejectedAt: at } : {}),
          ...(action === "cancel" ? { cancelledAt: at } : {}),
        },
        ...(!next ? { $unset: { operatorId: 1 } } : {}),
        $inc: { decisionVersion: 1 },
        $push: {
          history: {
            event,
            actorId: actor.id,
            at,
            from,
            to,
            previousOperatorId: previous,
            newOperatorId: next,
          },
        },
      },
      { session, runValidators: true },
    );
    if (!result.modifiedCount) throw conflict();
    await notify(session, row, "decision-" + (version + 1), recipients);
    return { requestStatus: to, version: version + 1 };
  });
}
