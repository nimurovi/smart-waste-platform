import { maxFeeMinor, minFeeMinor, needsFeeReview } from "./fee-policy.js";
import { verifiedPickup } from "./recycling.service.js";

import { collectionAction } from "./collection.service.js";
import { Types } from "mongoose";
import { z } from "zod";
import { authDatabase, type Principal } from "../access/access.service.js";
import AppError from "../../errors/AppError.js";
import { baseQuerySchema } from "../../validations/query.validation.js";

import { CollectionRequest as requestView } from "./request.model.js";
import cloudinary from "../../config/cloudinary.js";
import { localClock, slots } from "./request.validation.js";
import { canSchedule } from "./schedule.service.js";
import { cancellable } from "./request.service.js";

export function requestScope(actor: Principal) {
  switch (actor.role) {
    case "CUSTOMER":
      return { customerId: actor.id };
    case "OPERATOR":
      return { operatorId: actor.id };
    case "ADMIN":
      return {};
    default:
      throw new AppError(403, "Request access denied.");
  }
}

const listFields = {
  requestNumber: 1,
  requestStatus: 1,
  createdAt: 1,
  "pickup.areaName": 1,
  estimatedFeeMinor: 1,
  paymentStatus: 1,
} as const;

const assignedFields = {
  ...listFields,
  "customerSnapshot.name": 1,
  "pickup.address": 1,
  "pickup.cityOrDistrict": 1,
  "pickup.preferredDate": 1,
  "pickup.preferredSlotLabel": 1,
  "pickup.confirmedDate": 1,
  "pickup.confirmedSlot": 1,
  "items.categoryName": 1,
  "items.estimatedGrams": 1,
} as const;

const querySchema = baseQuerySchema
  .pick({ page: true, limit: true, search: true, sortOrder: true })
  .extend({
    feeReview: z.literal("1").optional(),
    payment: z.enum(["UNPAID", "PENDING", "PAID", "FAILED"]).optional(),
    status: z
      .enum([
        "REQUESTED",
        "APPROVED",
        "REJECTED",
        "SCHEDULED",
        "COLLECTED",
        "AWAITING_PAYMENT",
        "PAID",
        "COMPLETED",
        "CANCELLED",
      ])
      .optional(),
  });

export async function listRequests(actor: Principal, input: unknown) {
  const { page, limit, search, sortOrder, status, payment, feeReview } = querySchema.parse(input);
  const admin = actor.role === "ADMIN";
  const operator = actor.role === "OPERATOR";
  if (feeReview && !admin) throw new AppError(403, "Admin access required.");
  if (payment && !admin)
    throw new AppError(400, "Payment filtering is available on the Admin directory.");
  const keyword = search
    ? new RegExp(search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i")
    : undefined;
  const filter = {
    ...requestScope(actor),
    ...(keyword
      ? {
          $or: [
            { requestNumber: keyword },
            ...(admin || operator ? [{ "customerSnapshot.name": keyword }] : []),
            ...(operator
              ? [
                  { "pickup.areaName": keyword },
                  { "pickup.address": keyword },
                  { "items.categoryName": keyword },
                ]
              : []),
          ],
        }
      : {}),
    ...(feeReview
      ? {
          $and: [
            {
              requestStatus: { $in: ["COLLECTED" as const, "AWAITING_PAYMENT" as const] },
              paymentStatus: { $ne: "PAID" as const },
            },
            {
              $or: [
                { finalFeeMinor: { $lt: minFeeMinor } },
                { finalFeeMinor: { $gt: maxFeeMinor } },
              ],
            },
          ],
        }
      : {}),
    ...(payment ? { paymentStatus: payment } : {}),
    ...(status ? { requestStatus: status } : {}),
  };
  const sort = sortOrder === "asc" ? 1 : -1;
  const [data, total] = await Promise.all([
    requestView
      .find(
        filter,
        operator
          ? assignedFields
          : admin
            ? { ...listFields, "customerSnapshot.name": 1, finalFeeMinor: 1 }
            : listFields,
      )
      .sort({ createdAt: sort, _id: sort })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),
    requestView.countDocuments(filter),
  ]);
  const rows = admin
    ? data.map((row) => {
        if (!("finalFeeMinor" in row)) return row;
        const { finalFeeMinor, ...item } = row;
        return needsFeeReview({ ...item, finalFeeMinor }) ? { ...item, feeReview: true } : item;
      })
    : data;
  return { data: rows, meta: { page, limit, total, totalPages: Math.ceil(total / limit) } };
}

export async function requestDetails(
  actor: Principal,
  id: string,
  view: "shared" | "staff" = "shared",
) {
  const missing = () => new AppError(404, "Collection request not found.");
  if (!/^[a-f\d]{24}$/i.test(id)) throw missing();
  const record = await requestView
    .findOne(
      {
        _id: new Types.ObjectId(id),
        ...requestScope(actor),
      },
      {
        ...listFields,
        ...(actor.role === "ADMIN" ? { decisionVersion: 1, "customerSnapshot.email": 1 } : {}),
        ...(actor.role === "OPERATOR"
          ? { decisionVersion: 1, "pickup.preferredSlot": 1, "items.categoryId": 1 }
          : {}),
        ...(actor.role === "CUSTOMER" ? { paymentAttemptId: 1 } : {}),
        rejectionReason: 1,
        "pickup.address": 1,
        "pickup.cityOrDistrict": 1,
        "pickup.preferredDate": 1,
        "pickup.preferredSlotLabel": 1,
        "pickup.confirmedDate": 1,
        "pickup.confirmedSlot": 1,
        "pickup.instructions": 1,
        "items.categoryName": 1,
        "items.estimatedGrams": 1,
        "items.actualGrams": 1,
        "items.finalLineMinor": 1,
        "items.savedUnitPriceMinor": 1,
        "items.estimatedLineMinor": 1,
        "items.note": 1,
        "items.wasteImage": 1,
        "items.processingStatus": 1,
        completedAt: 1,
        "items.processing.processedAt": 1,
        "items.processing.centerName": 1,
        ...(view === "staff" && actor.role !== "CUSTOMER" ? { "items.processing.notes": 1 } : {}),
        "items.processing.recyclableGrams": 1,
        "items.processing.nonRecyclableGrams": 1,
        "customerSnapshot.name": 1,
        "customerSnapshot.phone": 1,
        "history.event": 1,
        "history.at": 1,
        "history.to": 1,
        collectionNotes: 1,
        collectionProof: 1,
        feeConfirmedAt: 1,
        collectionStartedAt: 1,
        collectedAt: 1,
        operatorId: 1,
        finalFeeMinor: 1,
      },
    )
    .lean();
  if (!record) throw missing();
  const { operatorId, items, decisionVersion, collectionProof, ...rest } = record;
  const operator =
    operatorId && /^[a-f0-9]{24}$/i.test(operatorId)
      ? await authDatabase()
          .collection("user")
          .findOne(
            { _id: new Types.ObjectId(operatorId), role: "OPERATOR" },
            { projection: { _id: 0, name: 1, phone: 1 } },
          )
      : null;
  const action = actor.role === "OPERATOR" ? collectionAction(record) : undefined;
  return {
    ...rest,
    ...(needsFeeReview(record) ? { feeReview: true } : {}),
    ...(view === "staff" &&
    actor.role === "OPERATOR" &&
    record.requestStatus === "PAID" &&
    (await verifiedPickup(actor.id, record._id))
      ? { recyclingVersion: decisionVersion ?? 0 }
      : {}),
    ...(action ? { collectionOptions: { action, version: decisionVersion ?? 0 } } : {}),
    proofUrl: privatePhoto(collectionProof),
    operator,
    ...(actor.role === "ADMIN"
      ? {
          operatorId,
          decisionVersion: decisionVersion ?? 0,
          canReview:
            cancellable.includes(record.requestStatus) &&
            !record.collectionStartedAt &&
            !record.collectedAt &&
            record.paymentStatus === "UNPAID",
        }
      : {}),
    ...(actor.role === "OPERATOR" && canSchedule(record)
      ? { scheduleOptions: { ...localClock(), slots, version: decisionVersion ?? 0 } }
      : {}),
    canCancel:
      actor.role === "CUSTOMER" &&
      cancellable.includes(record.requestStatus) &&
      !record.collectionStartedAt &&
      !record.collectedAt,
    items: items?.map(({ wasteImage, ...item }) => ({
      ...item,
      photoUrl: privatePhoto(wasteImage),
    })),
  };
}

function privatePhoto(
  photo?: { publicId?: string | null | undefined; format?: string | null | undefined } | null,
) {
  if (photo?.publicId && photo.format)
    return cloudinary.utils.private_download_url(photo.publicId, photo.format, {
      type: "authenticated",
      attachment: false,
      expires_at: Math.floor(Date.now() / 1000) + 300,
    });
}
