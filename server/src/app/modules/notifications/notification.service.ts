import { Schema, model, type ClientSession, type Types } from "mongoose";
import { authDatabase } from "../access/access.service.js";

const schema = new Schema(
  {
    userId: { type: String, required: true },
    requestId: { type: Schema.Types.ObjectId, required: true },
    eventKey: { type: String, required: true },
    requestNumber: { type: String, required: true },
    message: { type: String, required: true },
    createdAt: { type: Date, default: Date.now },
    readAt: Date,
  },
  { versionKey: false },
);
schema.index({ userId: 1, eventKey: 1 }, { unique: true });
schema.index({ userId: 1, createdAt: -1, _id: -1 });
export const Notification = model("Notification", schema, "notifications");

type RecordRef = { _id: Types.ObjectId; requestNumber: string };
export async function notify(
  session: ClientSession,
  request: RecordRef,
  event: string,
  recipients: { userId: string; message: string }[],
) {
  if (!recipients.length) return;
  await Notification.insertMany(
    recipients.map(({ userId, message }) => ({
      userId,
      message,
      requestId: request._id,
      requestNumber: request.requestNumber,
      eventKey: request._id.toHexString() + ":" + event,
    })),
    { session, ordered: true },
  );
}

export async function notifyAdmins(
  session: ClientSession,
  request: RecordRef,
  event: string,
  message: string,
) {
  const admins = await authDatabase()
    .collection("user")
    .find({ role: "ADMIN", isActive: true }, { session, projection: { _id: 1 } })
    .toArray();
  await notify(
    session,
    request,
    event,
    admins.map((admin) => ({ userId: admin._id.toHexString(), message })),
  );
}
