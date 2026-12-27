import mongoose, { Types, type PipelineStage, type ClientSession } from "mongoose";
import AppError from "../../errors/AppError.js";
import type { Principal } from "../access/access.service.js";
import { catalogs } from "../catalog/catalog.model.js";
import { Notification, notify } from "../notifications/notification.service.js";
import { Payment } from "../payments/payment.model.js";
import { CollectionRequest } from "./request.model.js";
import { balanced, recyclingQuery, type SortingCommand } from "./recycling.validation.js";

function operator(actor: Principal) {
  if (actor.role !== "OPERATOR") throw new AppError(403, "Operator access required.");
  return actor.id;
}
// Use the same receipt checks for the queue, the editor and each mutation.
// Project only a match marker, never the customer’s payment credentials or references.
function eligible(
  operatorId: string,
  status: "PAID" | "COMPLETED",
  id?: Types.ObjectId,
): PipelineStage[] {
  return [
    {
      $match: {
        operatorId,
        requestStatus: status,
        paymentStatus: "PAID",
        paidAt: { $type: "date" },
        collectedAt: { $type: "date" },
        feeConfirmedAt: { $type: "date" },
        currency: "BDT",
        finalFeeMinor: { $gt: 0 },
        paymentAttemptId: { $type: "string" },
        "items.0": { $exists: true },
        ...(id ? { _id: id } : {}),
      },
    },
    {
      $lookup: {
        from: Payment.collection.name,
        localField: "paymentAttemptId",
        foreignField: "attemptId",
        let: {
          request: "$_id",
          number: "$requestNumber",
          customer: "$customerId",
          amount: "$finalFeeMinor",
        },
        pipeline: [
          {
            $match: {
              status: "PAID",
              currency: "BDT",
              paidAt: { $type: "date" },
              transactionId: { $type: "string", $ne: "" },
              validationId: { $type: "string", $ne: "" },
              $expr: {
                $and: [
                  { $eq: ["$requestId", "$$request"] },
                  { $eq: ["$customerId", "$$customer"] },
                  { $eq: ["$requestNumber", "$$number"] },
                  { $eq: ["$amountMinor", "$$amount"] },
                ],
              },
            },
          },
          { $project: { _id: 1 } },
        ],
        as: "receipt",
      },
    },
    { $match: { "receipt.0": { $exists: true } } },
  ];
}
export async function verifiedPickup(
  operatorId: string,
  id: Types.ObjectId,
  session?: ClientSession,
) {
  const lookup = CollectionRequest.aggregate([
    ...eligible(operatorId, "PAID", id),
    { $project: { _id: 1 } },
  ]);
  if (session) lookup.session(session);
  return (await lookup).length === 1;
}
export async function recyclingQueue(actor: Principal, raw: unknown) {
  const { page, limit, status, search, sortOrder } = recyclingQuery.parse(raw);
  const direction = sortOrder === "asc" ? 1 : -1;
  const pipeline = eligible(operator(actor), status);
  if (search) {
    const match = new RegExp(search.replace(/[.*+?^$()|[\]\\{}]/g, "\\$&"), "i");
    pipeline.splice(1, 0, {
      $match: {
        $or: [
          { requestNumber: match },
          { "items.categoryName": match },
          { "pickup.areaName": match },
        ],
      },
    });
  }
  const [result] = await CollectionRequest.aggregate([
    ...pipeline,
    {
      $facet: {
        rows: [
          {
            $sort:
              status === "PAID"
                ? { paidAt: direction, _id: direction }
                : { completedAt: direction, _id: direction },
          },
          { $skip: (page - 1) * limit },
          { $limit: limit },
          {
            $project: {
              requestNumber: 1,
              paidAt: 1,
              completedAt: 1,
              area: "$pickup.areaName",
              "items.categoryName": 1,
              "items.actualGrams": 1,
              "items.processingStatus": 1,
            },
          },
        ],
        count: [{ $count: "total" }],
      },
    },
  ]);
  const total = result?.count[0]?.total ?? 0;
  return {
    data: result?.rows ?? [],
    meta: { page, limit, total, totalPages: Math.ceil(total / limit) },
  };
}
const missing = () => new AppError(404, "Assigned pickup not found.");
const stale = () => new AppError(409, "Refresh the pickup and check payment and sorting progress.");

export async function sortPickup(actor: Principal, id: string, input: SortingCommand) {
  const operatorId = operator(actor);
  if (!/^[0-9a-f]{24}$/i.test(id)) throw missing();
  const scope = { _id: new Types.ObjectId(id), operatorId };
  await Notification.init();
  return mongoose.connection.transaction(async (session) => {
    const row = await CollectionRequest.findOne(scope).session(session).lean();
    if (!row) throw missing();
    if (
      !row.paymentAttemptId ||
      row.decisionVersion !== input.version ||
      !(await verifiedPickup(operatorId, row._id, session))
    )
      throw stale();
    if (
      !row.items.length ||
      new Set(row.items.map((i) => String(i.categoryId))).size !== row.items.length
    )
      throw stale();
    const at = new Date();
    const complete = input.action === "complete";
    const to = complete ? "COMPLETED" : "PAID";
    let event = "Recycling completed";
    const fields: Record<string, unknown> = {};
    if (input.action === "process") {
      const index = row.items.findIndex((i) => String(i.categoryId) === input.categoryId);
      const item = row.items[index];
      if (!item) throw new AppError(422, "Choose a material from this pickup.");
      if (item.processingStatus !== "PENDING") throw stale();
      const { recyclableKg: recyclableGrams, nonRecyclableKg: nonRecyclableGrams, notes } = input;
      if (!balanced(item.actualGrams, recyclableGrams, nonRecyclableGrams))
        throw new AppError(
          422,
          "The two weights must equal the collected weight for this material.",
        );
      let destination = {};
      if (input.centerId) {
        // A concurrent center edit or deletion forces a retry before we commit the snapshot.
        const center = await catalogs.centers
          .findOne({ _id: input.centerId, active: true })
          .session(session)
          .lean();
        if (!center) throw new AppError(422, "Choose an active center or leave it blank.");
        const lock = await catalogs.centers.collection.updateOne(
          { _id: center._id, active: true },
          { $inc: { processingUses: 1 } },
          { session },
        );
        if (!lock.matchedCount) throw stale();
        destination = { centerId: center._id, centerName: center.name };
      }
      fields["items." + index + ".processing"] = {
        recyclableGrams,
        nonRecyclableGrams,
        ...destination,
        ...(notes ? { notes } : {}),
        processedBy: operatorId,
        processedAt: at,
      };
      fields["items." + index + ".processingStatus"] = "PROCESSED";
      event = "Sorted " + item.categoryName;
    } else {
      if (
        !row.items.every(
          (i) =>
            i.processingStatus === "PROCESSED" &&
            i.processing?.processedAt instanceof Date &&
            i.processing.processedBy === operatorId &&
            balanced(i.actualGrams, i.processing.recyclableGrams, i.processing.nonRecyclableGrams),
        )
      )
        throw stale();
      Object.assign(fields, { requestStatus: to, completedAt: at, completedBy: operatorId });
    }
    const update = await CollectionRequest.updateOne(
      {
        ...scope,
        decisionVersion: input.version,
        requestStatus: "PAID",
        paymentStatus: "PAID",
        paymentAttemptId: row.paymentAttemptId,
        completedAt: null,
      },
      {
        $set: fields,
        $inc: { decisionVersion: 1 },
        $push: { history: { event, at, from: "PAID", to, actorId: operatorId } },
      },
      { session, runValidators: true },
    );
    if (update.modifiedCount !== 1) throw stale();
    if (complete)
      await notify(session, row, "recycling-completed", [
        {
          userId: row.customerId,
          message: "Your pickup is complete. View the recycling summary for each material.",
        },
      ]);
    return { requestStatus: to, version: input.version + 1 };
  });
}
