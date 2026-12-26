import mongoose, { Types, type mongo } from "mongoose";
import AppError from "../../errors/AppError.js";
import { authDatabase } from "../access/access.service.js";
import cloudinary from "../../config/cloudinary.js";
import deleteFromCloudinary from "../../utils/deleteFromCloudinary.js";
import uploadToCloudinary from "../../utils/uploadToCloudinary.js";
import { listQuery, pageQuery, type OperatorEdit } from "./operator.validation.js";

const missing = () => new AppError(404, "Operator not found.");
const users = () => authDatabase().collection("user");
const requests = () => authDatabase().collection("collectionRequests");
function key(id: string) {
  if (!/^[a-f\d]{24}$/i.test(id)) throw missing();
  return { _id: new Types.ObjectId(id), role: "OPERATOR" };
}

const projection = {
  name: 1,
  email: 1,
  phone: 1,
  isActive: 1,
  createdAt: 1,
  mustChangePassword: 1,
  operatorPhoto: 1,
};
function summary(row: mongo.WithId<mongo.Document>) {
  return {
    id: row._id.toHexString(),
    name: row.name,
    email: row.email,
    phone: row.phone ?? "",
    isActive: row.isActive === true,
    createdAt: row.createdAt,
    pendingSetup: row.mustChangePassword === true,
  };
}

export async function listOperators(input: unknown) {
  const { search, status, sortBy, sortOrder, limit, page } = listQuery.parse(input);
  const keyword = search ? new RegExp(search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i") : null;
  const filter = {
    role: "OPERATOR",
    ...(status ? { isActive: status === "active" } : {}),
    ...(keyword ? { $or: [{ name: keyword }, { email: keyword }, { phone: keyword }] } : {}),
  };
  const direction = sortOrder === "asc" ? 1 : -1;
  const [rows, total, all, active] = await Promise.all([
    users()
      .find(filter, { projection })
      .collation({ locale: "en", strength: 2 })
      .sort({ [sortBy]: direction, _id: direction })
      .skip((page - 1) * limit)
      .limit(limit)
      .toArray(),
    users().countDocuments(filter),
    users().countDocuments({ role: "OPERATOR" }),
    users().countDocuments({ role: "OPERATOR", isActive: true }),
  ]);
  return {
    data: { operators: rows.map(summary), all, active },
    meta: { page, limit, total, totalPages: Math.ceil(total / limit) },
  };
}

// Prior assignments and recorded work count as history even after reassignment.
function historyFilter(id: string) {
  return {
    $or: [
      "operatorId",
      "history.actorId",
      "history.operatorId",
      "history.previousOperatorId",
      "history.newOperatorId",
      "items.processedBy",
      "items.processing.processedBy",
      "collectedBy",
    ].map((field) => ({ [field]: id })),
  };
}

export async function getOperator(id: string, input: unknown) {
  const { page, limit } = pageQuery.parse(input);
  const row = await users().findOne(key(id), { projection });
  if (!row) throw missing();
  const operator = summary(row);
  const filter = { operatorId: operator.id };
  const [records, stats, used] = await Promise.all([
    requests()
      .find(filter, {
        projection: {
          requestNumber: 1,
          requestStatus: 1,
          createdAt: 1,
          "pickup.areaName": 1,
        },
      })
      .sort({ createdAt: -1, _id: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .toArray(),
    requests()
      .aggregate<{ _id: string; count: number; grams: number }>([
        { $match: filter },
        { $project: { requestStatus: 1, grams: { $sum: "$items.actualGrams" } } },
        { $group: { _id: "$requestStatus", count: { $sum: 1 }, grams: { $sum: "$grams" } } },
      ])
      .toArray(),
    requests().findOne(historyFilter(operator.id), { projection: { _id: 1 } }),
  ]);
  const total = stats.reduce((sum, item) => sum + item.count, 0);
  const counts = Object.fromEntries(stats.map((item) => [item._id, item.count]));
  const collectedGrams = stats.reduce((sum, item) => sum + item.grams, 0);
  const photoUrl = row.operatorPhoto
    ? cloudinary.utils.private_download_url(row.operatorPhoto.publicId, row.operatorPhoto.format, {
        type: "authenticated",
        attachment: false,
        expires_at: Math.floor(Date.now() / 1000) + 300,
      })
    : null;
  return {
    data: { ...operator, photoUrl, hasHistory: !!used, counts, collectedGrams, records },
    meta: { page, limit, total, totalPages: Math.ceil(total / limit) },
  };
}

export async function editDetails(id: string, data: OperatorEdit) {
  const updated = await users().findOneAndUpdate(
    key(id),
    { $set: { ...data, updatedAt: new Date() } },
    { returnDocument: "after", projection },
  );
  if (!updated) throw missing();
  return summary(updated);
}

export async function setActive(id: string, isActive: boolean) {
  const filter = key(id);
  return mongoose.connection.transaction(async (session) => {
    const row = await users().findOneAndUpdate(
      filter,
      { $set: { isActive, updatedAt: new Date() } },
      { session, returnDocument: "after", projection },
    );
    if (!row) throw missing();
    if (!isActive)
      await authDatabase().collection("session").deleteMany({ userId: row._id }, { session });
    return summary(row);
  });
}

async function cleanup(publicId?: string) {
  if (!publicId) return;
  try {
    await deleteFromCloudinary({ publicId, deliveryType: "authenticated" });
  } catch {
    console.warn("Operator photo cleanup failed. Review authenticated Cloudinary assets.");
  }
}

export async function changePhoto(id: string, file?: Express.Multer.File) {
  const filter = key(id);
  if (!(await users().findOne(filter, { projection: { _id: 1 } }))) throw missing();
  const image = file ? await uploadToCloudinary(file.buffer, "operatorProfile") : null;
  const format = file?.mimetype === "image/jpeg" ? "jpg" : file?.mimetype.split("/")[1];
  const updatedAt = new Date();
  let previous;
  try {
    previous = await users().findOneAndUpdate(
      filter,
      image
        ? { $set: { operatorPhoto: { publicId: image.publicId, format }, updatedAt } }
        : { $unset: { operatorPhoto: "" }, $set: { updatedAt } },
      { projection: { operatorPhoto: 1 } },
    );
    if (!previous) throw missing();
  } catch (error) {
    await cleanup(image?.publicId);
    throw error;
  }
  await cleanup(previous.operatorPhoto?.publicId);
}

export async function removeOperator(id: string) {
  const filter = key(id);
  const userId = filter._id;
  const result = await mongoose.connection.transaction(async (session) => {
    // Write the user first to serialize competing changes to the same account.
    const row = await users().findOneAndUpdate(
      filter,
      { $set: { isActive: false, updatedAt: new Date() } },
      { session, projection },
    );
    if (!row) throw missing();
    const db = authDatabase();
    await db.collection("session").deleteMany({ userId }, { session });
    const used = await requests().findOne(historyFilter(userId.toHexString()), {
      session,
      projection: { _id: 1 },
    });
    if (used) return { action: "deactivated" };
    await db.collection("account").deleteMany({ userId }, { session });
    await users().deleteOne(filter, { session });
    return { action: "deleted", photo: row.operatorPhoto?.publicId };
  });
  await cleanup(result.photo);
  return { action: result.action };
}
