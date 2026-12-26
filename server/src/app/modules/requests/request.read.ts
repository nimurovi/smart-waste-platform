import { Schema, model, Types } from "mongoose";
import { z } from "zod";
import { authDatabase, type Principal } from "../access/access.service.js";
import AppError from "../../errors/AppError.js";
import { baseQuerySchema } from "../../validations/query.validation.js";

// A projection for authorized reads. It never saves or rewrites pickup records.
const requestView = model("RequestView", new Schema({
  customerId: { type: String, required: true },
  operatorId: String,
  requestNumber: String,
  requestStatus: String,
  paymentStatus: String,
  createdAt: Date,
  pickup: { areaName: String, address: String, preferredDate: String },
  customerSnapshot: { name: String },
  items: [{ categoryName: String, estimatedGrams: Number, actualGrams: Number }],
}, { autoIndex: false, autoCreate: false }), "collectionRequests");

export function requestScope(actor: Principal) {
  switch (actor.role) {
    case "CUSTOMER": return { customerId: actor.id };
    case "OPERATOR": return { operatorId: actor.id };
    case "ADMIN": return {};
    default: throw new AppError(403, "Request access denied.");
  }
}

const listFields = {
  requestNumber: 1, requestStatus: 1, createdAt: 1, "pickup.areaName": 1,
} as const;

const querySchema = baseQuerySchema.pick({ page: true, limit: true, search: true, sortOrder: true })
  .extend({
    status: z.enum(["REQUESTED", "APPROVED", "REJECTED", "SCHEDULED", "COLLECTED",
      "AWAITING_PAYMENT", "PAID", "COMPLETED", "CANCELLED"]).optional(),
  });

export async function listRequests(actor: Principal, input: unknown) {
  const { page, limit, search, sortOrder, status } = querySchema.parse(input);
  const filter = {
    ...requestScope(actor),
    ...(search ? { requestNumber: new RegExp(search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i") } : {}),
    ...(status ? { requestStatus: status } : {}),
  };
  const sort = sortOrder === "asc" ? 1 : -1;
  const [data, total] = await Promise.all([
    requestView.find(filter, listFields).sort({ createdAt: sort, _id: sort })
      .skip((page - 1) * limit).limit(limit).lean(),
    requestView.countDocuments(filter),
  ]);
  return { data, meta: { page, limit, total, totalPages: Math.ceil(total / limit) } };
}

export async function requestDetails(actor: Principal, id: string) {
  const missing = () => new AppError(404, "Collection request not found.");
  if (!/^[a-f\d]{24}$/i.test(id)) throw missing();
  const record = await requestView.findOne({
    _id: new Types.ObjectId(id), ...requestScope(actor),
  }, {
    ...listFields, "pickup.address": 1, "pickup.preferredDate": 1, paymentStatus: 1,
    "items.categoryName": 1, "items.estimatedGrams": 1, "items.actualGrams": 1,
    ...(actor.role !== "CUSTOMER" ? { "customerSnapshot.name": 1 } : {}),
  }).lean();
  if (!record) throw missing();
  return record;
}

export async function dashboard(actor: Principal) {
  const scope = requestScope(actor);
  const [counts, recent, operatorCount] = await Promise.all([
    requestView.aggregate<{ _id: string; count: number }>([
      { $match: scope },
      { $group: { _id: "$requestStatus", count: { $sum: 1 } } },
    ]),
    requestView.find(scope, listFields).sort({ createdAt: -1, _id: -1 }).limit(5).lean(),
    actor.role === "ADMIN" ? authDatabase().collection("user").countDocuments({ role: "OPERATOR" }) : undefined,
  ]);
  return {
    total: counts.reduce((sum, row) => sum + row.count, 0),
    counts: Object.fromEntries(counts.map(row => [row._id, row.count])),
    recent,
    ...(operatorCount !== undefined ? { operatorCount } : {}),
  };
}
