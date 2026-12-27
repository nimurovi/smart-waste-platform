import { requestScope } from "../requests/request.read.js";
import type { PipelineStage } from "mongoose";
import { authDatabase, type Principal } from "../access/access.service.js";
import { Payment } from "../payments/payment.model.js";
import { CollectionRequest } from "../requests/request.model.js";

const month = (date: string) => ({
  $dateToString: { format: "%Y-%m", date, timezone: "Asia/Dhaka" },
});
const collected = {
  $match: {
    collectedAt: { $type: "date" },
    requestStatus: { $in: ["COLLECTED", "AWAITING_PAYMENT", "PAID", "COMPLETED"] },
  },
};
const collectionWeight = { $set: { grams: { $sum: "$items.actualGrams" } } };
type Period = { _id: string; count: number; grams: number };
type Distribution = { _id: string | null; name: string; grams: number; count: number };
type Center = {
  _id: string | null;
  name: string;
  count: number;
  recyclableGrams: number;
  nonRecyclableGrams: number;
};
type Breakdown = {
  statuses: { _id: string; count: number }[];
  submissions?: Omit<Period, "grams">[];
  collections: Period[];
  categories?: Distribution[];
  areas?: Distribution[];
  centers?: Center[];
};
type Branch = PipelineStage.FacetPipelineStage[];
function facets(role: Principal["role"]) {
  const report: Record<string, Branch> = {
    statuses: [{ $group: { _id: "$requestStatus", count: { $sum: 1 } } }],
    collections: [
      collected,
      collectionWeight,
      { $group: { _id: month("$collectedAt"), count: { $sum: 1 }, grams: { $sum: "$grams" } } },
      { $sort: { _id: 1 } },
    ],
  };
  if (role === "CUSTOMER") return report;
  // Group item weights separately from request counts. Category snapshots can be renamed.
  report.categories = [
    collected,
    { $unwind: "$items" },
    { $match: { "items.actualGrams": { $gt: 0 } } },
    { $sort: { collectedAt: -1, _id: -1 } },
    {
      $group: {
        _id: "$items.categoryId",
        name: { $first: "$items.categoryName" },
        grams: { $sum: "$items.actualGrams" },
        count: { $sum: 1 },
      },
    },
    { $sort: { grams: -1, _id: 1 } },
  ];
  if (role === "OPERATOR") return report;
  report.submissions = [
    { $match: { createdAt: { $type: "date" } } },
    { $group: { _id: month("$createdAt"), count: { $sum: 1 } } },
    { $sort: { _id: 1 } },
  ];
  report.areas = [
    collected,
    collectionWeight,
    { $sort: { collectedAt: -1, _id: -1 } },
    {
      $group: {
        _id: { $ifNull: ["$pickup.areaId", null] },
        name: { $first: "$pickup.areaName" },
        count: { $sum: 1 },
        grams: { $sum: "$grams" },
      },
    },
    { $sort: { grams: -1, _id: 1 } },
  ];
  // A pickup may send more than one material to the same center.
  report.centers = [
    collected,
    { $unwind: "$items" },
    {
      $match: {
        "items.processingStatus": "PROCESSED",
        "items.processing.recyclableGrams": { $gte: 0 },
        "items.processing.nonRecyclableGrams": { $gte: 0 },
        $expr: {
          $eq: [
            "$items.actualGrams",
            { $add: ["$items.processing.recyclableGrams", "$items.processing.nonRecyclableGrams"] },
          ],
        },
      },
    },
    {
      $group: {
        _id: { center: { $ifNull: ["$items.processing.centerId", null] }, pickup: "$_id" },
        name: { $first: "$items.processing.centerName" },
        last: { $max: "$items.processing.processedAt" },
        recycled: { $sum: "$items.processing.recyclableGrams" },
        other: { $sum: "$items.processing.nonRecyclableGrams" },
      },
    },
    { $sort: { last: -1, "_id.pickup": -1 } },
    {
      $group: {
        _id: "$_id.center",
        name: { $first: "$name" },
        count: { $sum: 1 },
        recyclableGrams: { $sum: "$recycled" },
        nonRecyclableGrams: { $sum: "$other" },
      },
    },
    { $sort: { recyclableGrams: -1, _id: 1 } },
  ];
  return report;
}

async function settlements(actor: Principal) {
  if (actor.role === "OPERATOR") return [];
  // The verified receipt is the source of payment time. Join by pickup without expanding items.
  return Payment.aggregate<{ _id: string; minor: number }>([
    {
      $match: {
        ...(actor.role === "CUSTOMER" ? { customerId: actor.id } : {}),
        currency: "BDT",
        status: "PAID",
        paidAt: { $type: "date" },
        transactionId: { $type: "string", $ne: "" },
        validationId: { $type: "string", $ne: "" },
        amountMinor: { $gt: 0 },
      },
    },
    {
      $lookup: {
        from: CollectionRequest.collection.name,
        localField: "requestId",
        foreignField: "_id",
        as: "pickup",
        pipeline: [
          {
            $project: {
              customerId: 1,
              paymentAttemptId: 1,
              finalFeeMinor: 1,
              paymentStatus: 1,
              requestStatus: 1,
              currency: 1,
            },
          },
        ],
      },
    },
    { $unwind: "$pickup" },
    {
      $match: {
        "pickup.paymentStatus": "PAID",
        "pickup.requestStatus": { $in: ["PAID", "COMPLETED"] },
        "pickup.currency": "BDT",
        $expr: {
          $and: [
            { $eq: ["$pickup.customerId", "$customerId"] },
            { $eq: ["$pickup.paymentAttemptId", "$attemptId"] },
            { $eq: ["$pickup.finalFeeMinor", "$amountMinor"] },
          ],
        },
      },
    },
    { $group: { _id: month("$paidAt"), minor: { $sum: "$amountMinor" } } },
    { $sort: { _id: 1 } },
  ]);
}

export async function dashboard(actor: Principal) {
  const scope = requestScope(actor);
  const admin = actor.role === "ADMIN";
  const [records, recent, paid, operatorCount, customerCount] = await Promise.all([
    CollectionRequest.aggregate<Breakdown>([{ $match: scope }, { $facet: facets(actor.role) }]),
    CollectionRequest.find(scope, {
      requestNumber: 1,
      requestStatus: 1,
      createdAt: 1,
      "pickup.areaName": 1,
      estimatedFeeMinor: 1,
      paymentStatus: 1,
    })
      .sort({ createdAt: -1, _id: -1 })
      .limit(5)
      .lean(),
    settlements(actor),
    admin ? authDatabase().collection("user").countDocuments({ role: "OPERATOR" }) : undefined,
    admin ? authDatabase().collection("user").countDocuments({ role: "CUSTOMER" }) : undefined,
  ]);
  const report = records[0]!;
  const collectedGrams = report.collections.reduce((sum, r) => sum + r.grams, 0);
  const amount = paid.reduce((sum, r) => sum + r.minor, 0);
  const centers = report.centers ?? [];
  const common = {
    total: report.statuses.reduce((sum, r) => sum + r.count, 0),
    counts: Object.fromEntries(report.statuses.map((r) => [r._id, r.count])),
    recent,
    collectedGrams,
  };
  if (actor.role === "CUSTOMER") return { ...common, totalPaidMinor: amount };
  const operations = { ...common, collections: report.collections, categories: report.categories };
  if (!admin) return operations;
  return {
    ...operations,
    operatorCount,
    customerCount,
    totalRevenueMinor: amount,
    revenue: paid,
    submissions: report.submissions,
    areas: report.areas,
    centers,
    recyclableGrams: centers.reduce((s, r) => s + r.recyclableGrams, 0),
    nonRecyclableGrams: centers.reduce((s, r) => s + r.nonRecyclableGrams, 0),
  };
}
