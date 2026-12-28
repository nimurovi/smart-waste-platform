import mongoose, { Types, type ClientSession } from "mongoose";
import AppError from "../../errors/AppError.js";
import { authDatabase } from "../access/access.service.js";
import uploadToCloudinary from "../../utils/uploadToCloudinary.js";
import deleteFromCloudinary from "../../utils/deleteFromCloudinary.js";
import { catalogs, type CatalogEntry, type Kind } from "./catalog.model.js";
import { directoryQuery, parseEntry, statusInput, versionOnly } from "./catalog.validation.js";

const missing = () => new AppError(404, "This entry no longer exists.");
const stale = () => new AppError(409, "This entry has changed. Refresh the list and try again.");
function objectId(id: string) {
  if (!/^[a-f\d]{24}$/i.test(id)) throw missing();
  return new Types.ObjectId(id);
}

function view(row: CatalogEntry) {
  const { name, description, cityOrDistrict, acceptedExamples, pricePerKgMinor } = row;
  return {
    id: row._id.toHexString(),
    name,
    description,
    cityOrDistrict,
    acceptedExamples,
    pricePerKgMinor,
    imageUrl: row.image?.url,
  };
}
function adminView(row: CatalogEntry) {
  return {
    ...view(row),
    active: row.active,
    revision: row.revision,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

const refs = {
  categories: ["items.categoryId"],
  areas: ["pickup.areaId", "areaId"],
  centers: ["items.centerId", "items.processing.centerId"],
};
async function referenced(kind: Kind, id: Types.ObjectId, session?: ClientSession) {
  const values = [id, id.toHexString()];
  const doc = await authDatabase()
    .collection("collectionRequests")
    .findOne(
      { $or: refs[kind].map((field) => ({ [field]: { $in: values } })) },
      { projection: { _id: 1 }, ...(session ? { session } : {}) },
    );
  return !!doc;
}

async function cleanup(publicId?: string) {
  if (!publicId) return;
  try {
    await deleteFromCloudinary({ publicId, deliveryType: "upload" });
  } catch {
    console.warn("Category image cleanup failed. Review the Cloudinary categories folder.");
  }
}

export async function available(kind: Kind) {
  const rows = await catalogs[kind]
    .find({ active: true, ...(kind === "categories" ? { pricePerKgMinor: { $gt: 0 } } : {}) })
    .sort({ name: 1, _id: 1 })
    .lean();
  return rows.map(view);
}

export async function directory(kind: Kind, raw: unknown) {
  const { status, search, sortBy, sortOrder, page, limit } = directoryQuery.parse(raw);
  if (kind !== "categories" && sortBy === "pricePerKgMinor")
    throw new AppError(400, "Price sorting only applies to categories.");
  const pattern = search
    ? new RegExp(search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i")
    : undefined;
  const paths =
    kind === "categories"
      ? ["name", "description", "acceptedExamples"]
      : ["name", "cityOrDistrict", "description"];
  const filter = {
    ...(status ? { active: status === "active" } : {}),
    ...(pattern ? { $or: paths.map((s) => ({ [s]: pattern })) } : {}),
  };
  const model = catalogs[kind];
  const order = sortOrder === "desc" ? -1 : 1;
  const [rows, total, all, active] = await Promise.all([
    model
      .find(filter)
      .sort({ [sortBy]: order, _id: order })
      .collation({ locale: "en", strength: 2 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),
    model.countDocuments(filter),
    model.countDocuments(),
    model.countDocuments({ active: true }),
  ]);
  return {
    data: { items: rows.map(adminView), all, active },
    meta: { page, limit, total, totalPages: Math.ceil(total / limit) },
  };
}

export async function details(kind: Kind, id: string) {
  const row = await catalogs[kind].findById(objectId(id)).lean();
  if (!row) throw missing();
  return { ...adminView(row), inUse: await referenced(kind, row._id) };
}

export async function save(kind: Kind, raw: unknown, file?: Express.Multer.File, id?: string) {
  const { data, version } = parseEntry(kind, raw, id !== undefined);
  const model = catalogs[kind];
  const prior = id === undefined ? null : await model.findById(objectId(id)).lean();
  if (id !== undefined && !prior) throw missing();
  if (prior && version !== prior.revision) throw stale();
  if (!prior && kind === "categories" && !file) throw new AppError(400, "Choose a category image.");

  // The unique index also covers concurrent submissions.
  await model.init();
  const duplicate = await model.exists({
    nameKey: data.nameKey,
    ...(prior ? { _id: { $ne: prior._id } } : {}),
  });
  if (duplicate) throw new AppError(409, "That name is already in use.");
  const image = file ? await uploadToCloudinary(file.buffer, "category") : null;
  const update: Partial<CatalogEntry> = {
    name: data.name,
    active: data.active,
    nameKey: data.nameKey,
    ...(data.description ? { description: data.description } : {}),
    ...("cityOrDistrict" in data && data.cityOrDistrict
      ? { cityOrDistrict: data.cityOrDistrict }
      : {}),
    ...("pricePerKgMinor" in data
      ? { pricePerKgMinor: data.pricePerKgMinor, acceptedExamples: data.acceptedExamples }
      : {}),
    ...(image?.url ? { image: { publicId: image.publicId, url: image.url } } : {}),
  };
  // A blank optional center field clears the old value on edit.
  const unset: Record<string, 1> = {};
  if (kind === "centers") {
    for (const field of ["description", "cityOrDistrict"] as const)
      if (!update[field]) unset[field] = 1;
  }
  let saved;
  try {
    saved = prior
      ? await model
          .findOneAndUpdate(
            { _id: prior._id, revision: prior.revision },
            { $set: update, $unset: unset, $inc: { revision: 1 } },
            { returnDocument: "after", runValidators: true },
          )
          .lean()
      : (await model.create(update)).toObject();
    if (!saved) throw stale();
  } catch (error) {
    await cleanup(image?.publicId);
    throw error;
  }
  // Leave the previous image in place whenever a historical pickup could use it.
  if (image && prior?.image) {
    try {
      if (!(await referenced(kind, prior._id))) await cleanup(prior.image.publicId);
    } catch {
      console.warn("Historical category image retained because the reference check failed.");
    }
  }
  return adminView(saved);
}

export async function setActive(kind: Kind, id: string, raw: unknown) {
  const { revision, active } = statusInput.parse(raw);
  const _id = objectId(id);
  const row = await catalogs[kind]
    .findOneAndUpdate(
      {
        _id,
        revision,
        ...(active && kind === "categories" ? { pricePerKgMinor: { $gt: 0 } } : {}),
      },
      { $set: { active }, $inc: { revision: 1 } },
      { returnDocument: "after" },
    )
    .lean();
  if (!row) {
    if (!(await catalogs[kind].exists({ _id }))) throw missing();
    throw stale();
  }
  return adminView(row);
}

export async function remove(kind: Kind, id: string, raw: unknown) {
  const { revision } = versionOnly.parse(raw);
  const _id = objectId(id);
  const model = catalogs[kind];
  const outcome = await mongoose.connection.transaction(async (session) => {
    const prior = await model
      .findOneAndUpdate(
        { _id, revision },
        { $set: { active: false }, $inc: { revision: 1 } },
        { session, returnDocument: "before" },
      )
      .lean();
    if (!prior) {
      if (!(await model.exists({ _id }).session(session))) throw missing();
      throw stale();
    }
    if (await referenced(kind, _id, session)) return { action: "deactivated" };
    await model.deleteOne({ _id }, { session });
    return { action: "deleted", publicId: prior.image?.publicId };
  });
  await cleanup(outcome.publicId);
  return { action: outcome.action };
}
