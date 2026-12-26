import { Schema, model } from "mongoose";
const ref = Schema.Types.ObjectId;
const item = new Schema(
  {
    categoryId: { type: ref, required: true },
    categoryName: String,
    description: String,
    imageUrl: String,
    acceptedExamples: [String],
    savedUnitPriceMinor: { type: Number, required: true, min: 0 },
    estimatedGrams: { type: Number, min: 1, required: true },
    estimatedLineMinor: Number,
    note: String,
    wasteImage: { publicId: String, format: String },
    actualGrams: Number,
    processingStatus: { type: String, enum: ["PENDING", "PROCESSED"], default: "PENDING" },
    processing: {
      recyclableGrams: Number,
      nonRecyclableGrams: Number,
      centerId: ref,
      notes: String,
    },
  },
  { _id: false, strict: "throw" },
);
const request = new Schema(
  {
    requestNumber: { type: String, required: true, unique: true },
    customerId: { type: String, required: true },
    submissionId: { type: String, required: true },
    submissionDigest: String,
    customerSnapshot: { name: String, phone: String, email: String },
    pickup: {
      areaId: ref,
      areaName: String,
      cityOrDistrict: String,
      address: String,
      preferredDate: String,
      preferredSlot: String,
      preferredSlotLabel: String,
      instructions: String,
      confirmedDate: String,
      confirmedSlot: String,
    },
    items: [item],
    currency: { type: String, default: "BDT" },
    estimatedFeeMinor: { type: Number, required: true, min: 0 },
    finalFeeMinor: Number,
    operatorId: String,
    collectionStartedAt: Date,
    collectedAt: Date,
    collectionNotes: String,
    cancelledAt: Date,
    requestStatus: {
      type: String,
      enum: [
        "REQUESTED",
        "APPROVED",
        "REJECTED",
        "SCHEDULED",
        "COLLECTED",
        "AWAITING_PAYMENT",
        "PAID",
        "COMPLETED",
        "CANCELLED",
      ],
      default: "REQUESTED",
    },
    paymentStatus: {
      type: String,
      enum: ["UNPAID", "PENDING", "PAID", "FAILED"],
      default: "UNPAID",
    },
    history: [{ _id: false, event: String, actorId: String, at: Date, from: String, to: String }],
  },
  { timestamps: true, strict: "throw", versionKey: false },
);
request.index(
  { customerId: 1, submissionId: 1 },
  { unique: true, partialFilterExpression: { submissionId: { $type: "string" } } },
);
request.index({ customerId: 1, createdAt: -1, _id: -1 });
request.index({ "items.categoryId": 1 });
request.index({ "pickup.areaId": 1 });
export const CollectionRequest = model("CollectionRequest", request, "collectionRequests");
