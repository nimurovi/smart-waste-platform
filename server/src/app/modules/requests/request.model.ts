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
    actualGrams: { type: Number, min: 0 },
    finalLineMinor: { type: Number, min: 0 },
    processingStatus: { type: String, enum: ["PENDING", "PROCESSED"], default: "PENDING" },
    processing: {
      recyclableGrams: Number,
      nonRecyclableGrams: Number,
      centerId: ref,
      centerName: String,
      processedAt: Date,
      processedBy: String,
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
      confirmedSlotId: String,
    },
    items: [item],
    currency: { type: String, default: "BDT" },
    estimatedFeeMinor: { type: Number, required: true, min: 0 },
    finalFeeMinor: Number,
    operatorId: String,
    decisionVersion: { type: Number, default: 0 },
    approvedBy: String,
    approvedAt: Date,
    assignedAt: Date,
    scheduledAt: Date,
    scheduledBy: String,
    rejectedAt: Date,
    rejectionReason: String,
    collectionStartedAt: Date,
    collectedAt: Date,
    collectionStartedBy: String,
    collectedBy: String,
    feeConfirmedBy: String,
    feeConfirmedAt: Date,
    paymentAttemptId: String,
    paidAt: Date,
    completedBy: String,
    completedAt: Date,
    collectionProof: { publicId: String, format: String },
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
    history: [
      {
        _id: false,
        event: String,
        actorId: String,
        previousOperatorId: String,
        newOperatorId: String,
        at: Date,
        from: String,
        to: String,
      },
    ],
  },
  { timestamps: true, strict: "throw", versionKey: false },
);
request.index(
  { customerId: 1, submissionId: 1 },
  { unique: true, partialFilterExpression: { submissionId: { $type: "string" } } },
);
request.index({ customerId: 1, createdAt: -1, _id: -1 });
request.index({ operatorId: 1, createdAt: -1, _id: -1 });
request.index({ operatorId: 1, requestStatus: 1, createdAt: -1 });
request.index({ createdAt: -1, _id: -1 });
request.index({ "items.categoryId": 1 });
request.index({ "pickup.areaId": 1 });
export const CollectionRequest = model("CollectionRequest", request, "collectionRequests");
