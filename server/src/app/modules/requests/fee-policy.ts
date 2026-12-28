import AppError from "../../errors/AppError.js";

// BDT in poisha. Apply the gateway limits once, after rounding each material.
export const minFeeMinor = 1_000;
export const maxFeeMinor = 50_000_000;

export function payable(amount: number) {
  return Number.isSafeInteger(amount) && amount >= minFeeMinor && amount <= maxFeeMinor;
}

export function requirePayable(amount: number) {
  if (!payable(amount))
    throw new AppError(
      422,
      amount < minFeeMinor
        ? "The total must reach ৳10. Combine more waste before pickup."
        : "The total cannot exceed ৳500,000. Arrange separate pickups.",
    );
}

export function needsFeeReview(row: {
  requestStatus: string;
  paymentStatus: string;
  finalFeeMinor?: number | null | undefined;
}) {
  return (
    (row.requestStatus === "COLLECTED" || row.requestStatus === "AWAITING_PAYMENT") &&
    row.paymentStatus !== "PAID" &&
    row.finalFeeMinor != null &&
    !payable(row.finalFeeMinor)
  );
}
