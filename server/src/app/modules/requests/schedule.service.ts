import mongoose from "mongoose";
import AppError from "../../errors/AppError.js";
import type { Principal } from "../access/access.service.js";
import { Notification, notify } from "../notifications/notification.service.js";
import { CollectionRequest } from "./request.model.js";
import { futureSlot, type Schedule } from "./request.validation.js";

type State = {
  requestStatus: string;
  paymentStatus: string;
  collectionStartedAt?: Date | null | undefined;
  collectedAt?: Date | null | undefined;
};
export function canSchedule(row: State) {
  return (
    row.requestStatus === "APPROVED" &&
    row.paymentStatus === "UNPAID" &&
    !row.collectionStartedAt &&
    !row.collectedAt
  );
}

const missing = () => new AppError(404, "Assigned pickup not found.");
const changed = () => new AppError(409, "This pickup has changed. Refresh before scheduling.");

export async function schedulePickup(actor: Principal, id: string, input: Schedule) {
  if (actor.role !== "OPERATOR")
    throw new AppError(403, "Only the assigned Operator can schedule a pickup.");
  if (!/^[0-9a-f]{24}$/i.test(id)) throw missing();
  const scope = { _id: id, operatorId: actor.id };
  const { confirmedDate, confirmedSlot, version } = input;
  await Notification.init();
  return mongoose.connection.transaction(async (session) => {
    const row = await CollectionRequest.findOne(scope, {
      requestStatus: 1,
      paymentStatus: 1,
      collectionStartedAt: 1,
      collectedAt: 1,
      decisionVersion: 1,
      customerId: 1,
      requestNumber: 1,
    })
      .session(session)
      .lean();
    if (!row) throw missing();
    if (!canSchedule(row) || (row.decisionVersion ?? 0) !== version) throw changed();
    // A transaction retry must recheck the time, assignment and decision version.
    const at = new Date();
    const label = futureSlot(confirmedDate, confirmedSlot, at);
    const result = await CollectionRequest.updateOne(
      {
        ...scope,
        requestStatus: "APPROVED",
        paymentStatus: "UNPAID",
        decisionVersion: version === 0 ? { $in: [null, 0] } : version,
        collectionStartedAt: null,
        collectedAt: null,
      },
      {
        $set: {
          "pickup.confirmedDate": confirmedDate,
          "pickup.confirmedSlotId": confirmedSlot,
          "pickup.confirmedSlot": label,
          scheduledAt: at,
          scheduledBy: actor.id,
          requestStatus: "SCHEDULED",
        },
        $inc: { decisionVersion: 1 },
        $push: {
          history: {
            event: "Pickup scheduled",
            actorId: actor.id,
            at,
            from: "APPROVED",
            to: "SCHEDULED",
          },
        },
      },
      { session, runValidators: true },
    );
    if (!result.modifiedCount) throw changed();
    await notify(session, row, "scheduled-" + (version + 1), [
      {
        userId: row.customerId,
        message: "Pickup confirmed for " + confirmedDate + " · " + label + " (Dhaka time).",
      },
    ]);
    return { requestStatus: "SCHEDULED", confirmedDate, confirmedSlot: label };
  });
}
