// Display only. Express recomputes totals from stored rates on every write.
export const feeRange = "৳10 to ৳500,000";
export const minFeeMinor = 1000;
export const maxFeeMinor = 50000000;

export function feePreview(lines: { kg: string; rate?: number }[]) {
  if (!lines.length) return;
  let total = BigInt(0);
  for (const { kg, rate } of lines) {
    if (
      !/^\d{1,5}(?:\.\d{1,3})?$/.test(kg.trim()) ||
      rate == null ||
      !Number.isSafeInteger(rate) ||
      rate < 0
    )
      return;
    const [whole, part = ""] = kg.trim().split(".");
    const grams = Number(whole) * 1000 + Number(part.padEnd(3, "0"));
    total += (BigInt(grams) * BigInt(rate) + BigInt(500)) / BigInt(1000);
  }
  return Number(total);
}

export function feeWarning(total: number, operator = false) {
  if (total >= minFeeMinor && total <= maxFeeMinor) return;
  if (operator)
    return (
      "Do not take the waste. The measured fee must be " +
      feeRange +
      ". Keep the actual weights accurate and contact an Admin to arrange another pickup."
    );
  return total < minFeeMinor
    ? "The estimated total must reach ৳10. Combine more waste in this pickup."
    : "The estimated total exceeds ৳500,000. Divide the waste into separate pickups.";
}
