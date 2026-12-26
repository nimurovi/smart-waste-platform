import { Schema, model, type Types } from "mongoose";

export type Kind = "categories" | "areas" | "centers";

export interface CatalogEntry {
  _id: Types.ObjectId;
  name: string;
  nameKey: string;
  active: boolean;
  revision: number;
  description?: string;
  cityOrDistrict?: string;
  acceptedExamples?: string[];
  pricePerKgMinor?: number;
  image?: { publicId: string; url: string };
  createdAt: Date;
  updatedAt: Date;
}

// Each catalog has its own collection. Requests refer to these documents by ObjectId.
function buildModel(kind: Kind, collection: string) {
  const schema = new Schema<CatalogEntry>(
    {
      name: { type: String, trim: true, required: true, maxlength: 100 },
      nameKey: { type: String, required: true, unique: true },
      active: { type: Boolean, required: true },
      revision: { type: Number, default: 1, min: 1 },
      description: { type: String, required: kind !== "centers", maxlength: 600 },
      cityOrDistrict: { type: String, required: kind === "areas", maxlength: 100 },
      ...(kind === "categories"
        ? {
            acceptedExamples: { type: [String], required: true },
            pricePerKgMinor: {
              type: Number,
              required: true,
              min: 0,
              validate: Number.isSafeInteger,
            },
            image: {
              publicId: { type: String, required: true },
              url: { type: String, required: true },
            },
          }
        : {}),
    },
    { timestamps: true, versionKey: false, strict: "throw" },
  );
  schema.index({ active: 1, name: 1 });
  return model<CatalogEntry>(collection, schema, collection);
}

export const catalogs = {
  categories: buildModel("categories", "wasteCategories"),
  areas: buildModel("areas", "serviceAreas"),
  centers: buildModel("centers", "recyclingCenters"),
};
