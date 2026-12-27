import { Schema, model } from "mongoose";

// One record per hosted checkout. Credentials, callback payloads and card data are never persisted.
const schema = new Schema(
  {
    requestId: { type: Schema.Types.ObjectId, required: true },
    customerId: { type: String, required: true },
    requestNumber: { type: String, required: true },
    attemptId: { type: String, required: true, unique: true },
    gateway: { type: String, enum: ["SSLCOMMERZ_SANDBOX"], default: "SSLCOMMERZ_SANDBOX" },
    currency: { type: String, enum: ["BDT"], required: true },
    amountMinor: {
      type: Number,
      required: true,
      min: 1000,
      max: 50000000,
      validate: Number.isSafeInteger,
    },
    status: { type: String, enum: ["PENDING", "FAILED", "UNPAID", "PAID"], required: true },
    reason: { type: String, enum: ["cancelled", "expired", "failed", "initialization"] },
    sessionKey: { type: String, select: false },
    hostedUrl: { type: String, select: false },
    transactionId: String,
    validationId: { type: String, select: false },
    method: String,
    paidAt: Date,
    closedAt: Date,
    // Lease for recovery if an application process stops before returning a checkout link.
    openingUntil: Date,
  },
  { timestamps: true, versionKey: false, strict: "throw" },
);
schema.index({ customerId: 1, createdAt: -1, _id: -1 });
for (const status of ["PENDING", "PAID"]) {
  schema.index(
    { requestId: 1 },
    {
      name: "one_" + status.toLowerCase() + "_per_pickup",
      unique: true,
      partialFilterExpression: { status },
    },
  );
}
schema.index(
  { gateway: 1, transactionId: 1 },
  { unique: true, partialFilterExpression: { transactionId: { $type: "string" } } },
);
schema.index(
  { gateway: 1, validationId: 1 },
  { unique: true, partialFilterExpression: { validationId: { $type: "string" } } },
);
export const Payment = model("Payment", schema, "payments");
