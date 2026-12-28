import { payable } from "../requests/fee-policy.js";
import { randomBytes } from "node:crypto";
import mongoose from "mongoose";
import AppError from "../../errors/AppError.js";
import type { Principal } from "../access/access.service.js";
import { Notification, notify } from "../notifications/notification.service.js";
import { CollectionRequest } from "../requests/request.model.js";
import { Payment } from "./payment.model.js";
import {
  amountText,
  openSession,
  sandbox,
  validCheckout,
  verifySession,
  type PaymentOutcome,
} from "./sslcommerz.js";

const missing = () => new AppError(404, "Payment or pickup not found.");
const changed = () =>
  new AppError(409, "Checkout is unavailable for the current pickup state. Refresh your pickup.");
const publicFields = {
  attemptId: 1,
  requestNumber: 1,
  requestId: 1,
  amountMinor: 1,
  currency: 1,
  status: 1,
  reason: 1,
  transactionId: 1,
  method: 1,
  paidAt: 1,
  createdAt: 1,
  closedAt: 1,
  _id: 0,
};
export const referencePattern = /^SW[0-9a-f]{26}$/;
function owner(actor: Principal) {
  if (actor.role !== "CUSTOMER") throw new AppError(403, "Customer account required.");
  return actor.id;
}
export async function history(actor: Principal, page: number) {
  const scope = { customerId: owner(actor) };
  const limit = 10;
  const [data, total] = await Promise.all([
    Payment.find(scope, publicFields)
      .sort({ createdAt: -1, _id: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),
    Payment.countDocuments(scope),
  ]);
  return { data, meta: { total, limit, page, totalPages: Math.ceil(total / limit) } };
}
export async function details(actor: Principal, attemptId: string) {
  if (!referencePattern.test(attemptId)) throw missing();
  const record = await Payment.findOne(
    { customerId: owner(actor), attemptId },
    publicFields,
  ).lean();
  if (!record) throw missing();
  return record;
}

// Commit the attempt, pickup and receipt together. Each retry rechecks the active reference.
async function closeAttempt(attemptId: string, result: PaymentOutcome) {
  await Promise.all([Payment.init(), Notification.init()]);
  await mongoose.connection.transaction(async (session) => {
    const attempt = await Payment.findOne({ attemptId }).session(session).lean();
    if (!attempt) throw missing();
    if (attempt.status !== "PENDING") return;
    const { requestId, customerId, amountMinor, requestNumber } = attempt;
    const paid = result.status === "PAID";
    const at = new Date();
    const saved = await Payment.updateOne(
      {
        _id: attempt._id,
        status: "PENDING",
        ...("reason" in result && result.reason === "initialization"
          ? { sessionKey: null }
          : { sessionKey: { $type: "string" } }),
      },
      {
        $set: { ...result, closedAt: at, ...(paid ? { paidAt: at } : {}) },
        $unset: { hostedUrl: 1, sessionKey: 1, openingUntil: 1 },
      },
      { session, runValidators: true },
    );
    if (saved.modifiedCount !== 1) throw changed();
    const to = paid ? "PAID" : "AWAITING_PAYMENT";
    const event = paid
      ? "Payment verified"
      : result.status === "UNPAID"
        ? "Checkout cancelled"
        : "Checkout failed";
    const update = await CollectionRequest.updateOne(
      {
        _id: requestId,
        customerId,
        requestNumber,
        requestStatus: "AWAITING_PAYMENT",
        paymentStatus: "PENDING",
        paymentAttemptId: attemptId,
        currency: "BDT",
        finalFeeMinor: amountMinor,
        feeConfirmedAt: { $type: "date" },
        paidAt: null,
      },
      {
        $set: { paymentStatus: result.status, requestStatus: to, ...(paid ? { paidAt: at } : {}) },
        $push: { history: { event, at, from: "AWAITING_PAYMENT", to } },
        $inc: { decisionVersion: 1 },
      },
      { session, runValidators: true },
    );
    if (update.modifiedCount !== 1) throw changed();
    if (paid)
      await notify(session, { _id: requestId, requestNumber }, "payment-verified", [
        {
          userId: customerId,
          message:
            "Payment verified for ৳" + amountText(amountMinor) + " in the SSLCommerz sandbox.",
        },
      ]);
  });
}
async function check(attemptId: string) {
  const attempt = await Payment.findOne({ attemptId }).select("+sessionKey").lean();
  if (!attempt) throw missing();
  if (attempt.status !== "PENDING") return true;
  if (!attempt.sessionKey) {
    // No hosted URL can have left this server until a session key was durably stored.
    if (!attempt.openingUntil || attempt.openingUntil.getTime() > Date.now()) return false;
    await closeAttempt(attemptId, { status: "FAILED", reason: "initialization" });
    return true;
  }
  const result = await verifySession(attempt, attempt.sessionKey);
  if (result.status === "PENDING") return false;
  await closeAttempt(attemptId, result);
  return true;
}
const checks = new Map<string, Promise<boolean>>();
export function reconcile(attemptId: string) {
  if (!referencePattern.test(attemptId)) throw missing();
  const current = checks.get(attemptId);
  if (current) return current;
  const result = check(attemptId).finally(() => checks.delete(attemptId));
  checks.set(attemptId, result);
  return result;
}

export async function checkout(actor: Principal, id: string, postcode: string) {
  const customerId = owner(actor);
  if (!/^[a-f0-9]{24}$/i.test(id)) throw missing();
  await Payment.init();
  const order = await mongoose.connection.transaction(async (session) => {
    const row = await CollectionRequest.findOne({ _id: id, customerId }).session(session).lean();
    if (!row) throw missing();
    const amountMinor = row.finalFeeMinor;
    if (
      row.requestStatus !== "AWAITING_PAYMENT" ||
      !row.feeConfirmedAt ||
      !row.collectedAt ||
      row.paidAt ||
      row.currency !== "BDT" ||
      amountMinor == null ||
      !Number.isSafeInteger(amountMinor)
    )
      throw changed();
    if (!payable(amountMinor))
      throw new AppError(422, "Fee outside the SSLCommerz checkout range.");
    sandbox();
    if (row.paymentStatus === "PENDING" && row.paymentAttemptId) {
      const pending = await Payment.findOne({
        attemptId: row.paymentAttemptId,
        customerId,
        requestId: row._id,
        status: "PENDING",
        amountMinor,
      })
        .select("+hostedUrl")
        .session(session)
        .lean();
      if (!pending) throw changed();
      return { kind: "existing" as const, attemptId: pending.attemptId };
    }
    if (!["UNPAID", "FAILED"].includes(row.paymentStatus)) throw changed();
    const name = row.customerSnapshot?.name,
      email = row.customerSnapshot?.email,
      phone = row.customerSnapshot?.phone,
      address = row.pickup?.address,
      city = row.pickup?.cityOrDistrict;
    if (!name || !email || email.length > 50 || !phone || !address || !city)
      throw new AppError(422, "Check pickup contact information.");
    const attemptId = "SW" + randomBytes(13).toString("hex");
    const updated = await CollectionRequest.updateOne(
      {
        _id: row._id,
        customerId,
        paymentStatus: row.paymentStatus,
        requestStatus: "AWAITING_PAYMENT",
        finalFeeMinor: amountMinor,
        paidAt: null,
      },
      {
        $set: { paymentStatus: "PENDING", paymentAttemptId: attemptId },
        $inc: { decisionVersion: 1 },
      },
      { session, runValidators: true },
    );
    if (updated.modifiedCount !== 1) throw changed();
    await Payment.create(
      [
        {
          requestId: row._id,
          customerId,
          requestNumber: row.requestNumber,
          attemptId,
          amountMinor,
          currency: "BDT",
          status: "PENDING",
          openingUntil: new Date(Date.now() + 90000),
        },
      ],
      { session },
    );
    return {
      kind: "new" as const,
      attemptId,
      amountMinor,
      contact: { name, email, phone, address, city, postcode },
    };
  });
  if (order.kind === "existing") return resume(actor, order.attemptId);
  const { attemptId } = order;
  // Never issue network requests inside a transaction that MongoDB might retry.
  let opened;
  try {
    opened = await openSession(order, order.contact);
  } catch (e) {
    await closeAttempt(attemptId, { status: "FAILED", reason: "initialization" });
    throw e;
  }
  const saved = await Payment.updateOne(
    { attemptId, status: "PENDING", sessionKey: null, openingUntil: { $gt: new Date() } },
    { $set: opened, $unset: { openingUntil: 1 } },
  );
  if (saved.modifiedCount !== 1) throw changed();
  return { attemptId, url: opened.hostedUrl };
}
export async function resume(actor: Principal, attemptId: string) {
  const view = await details(actor, attemptId);
  if (view.status !== "PENDING") return { attemptId };
  if (!payable(view.amountMinor)) throw changed();
  if (await reconcile(attemptId)) return { attemptId };
  const attempt = await Payment.findOne({ customerId: actor.id, attemptId, status: "PENDING" })
    .select("+hostedUrl")
    .lean();
  if (!attempt?.hostedUrl || !validCheckout(attempt.hostedUrl)) return { attemptId };
  if (attempt.amountMinor !== view.amountMinor) throw changed();
  const eligible = await CollectionRequest.exists({
    _id: attempt.requestId,
    customerId: actor.id,
    paymentAttemptId: attemptId,
    requestStatus: "AWAITING_PAYMENT",
    paymentStatus: "PENDING",
    finalFeeMinor: attempt.amountMinor,
    paidAt: null,
  });
  if (!eligible) throw changed();
  return { attemptId, url: attempt.hostedUrl };
}
