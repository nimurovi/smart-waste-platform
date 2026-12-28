import { requirePayable } from "./fee-policy.js";
import { z } from "zod";
import AppError from "../../errors/AppError.js";
import { grams, lineFee } from "./request.validation.js";

const version = z.number().int().nonnegative();
const measurement = z.strictObject({
  categoryId: z.string().regex(/^[a-f0-9]{24}$/),
  actualKg: z
    .string()
    .trim()
    .regex(/^\d{1,5}(?:\.\d{1,3})?$/),
});
const command = z.discriminatedUnion("action", [
  z.strictObject({
    action: z.literal("start"),
    version,
    items: z.array(measurement).min(1).max(50),
  }),
  z.strictObject({
    action: z.literal("record"),
    version,
    items: z.array(measurement).min(1).max(50),
    notes: z.string().trim().max(600).optional(),
  }),
  z.strictObject({ action: z.literal("confirm"), version }),
]);
export type CollectionCommand = z.infer<typeof command>;

export function collectionInput(body: unknown, multipart: boolean) {
  if (multipart) {
    const { payload } = z.strictObject({ payload: z.string() }).parse(body);
    try {
      body = JSON.parse(payload);
    } catch {
      throw new AppError(400, "Invalid collection form.");
    }
  }
  const data = command.parse(body);
  if (multipart && data.action !== "record")
    throw new AppError(400, "Only the collection record accepts a proof image.");
  return data;
}

type Snapshot = { categoryId: { toString(): string }; savedUnitPriceMinor: number };
export function calculateCollection(saved: Snapshot[], entries: z.infer<typeof measurement>[]) {
  const actual = new Map(entries.map((e) => [e.categoryId, grams(e.actualKg)]));
  const mismatch = () => new AppError(422, "Enter one weight for each requested material.");
  if (entries.length !== saved.length || actual.size !== entries.length) throw mismatch();
  let finalFeeMinor = 0;
  let totalGrams = 0;
  const lines = saved.map(({ categoryId, savedUnitPriceMinor }) => {
    const key = String(categoryId);
    const actualGrams = actual.get(key);
    if (actualGrams === undefined) throw mismatch();
    actual.delete(key);
    if (!Number.isSafeInteger(savedUnitPriceMinor) || savedUnitPriceMinor < 0)
      throw new AppError(409, "A saved price is unavailable. Contact an Admin.");
    const finalLineMinor = lineFee(actualGrams, savedUnitPriceMinor);
    finalFeeMinor += finalLineMinor;
    totalGrams += actualGrams;
    if (!Number.isSafeInteger(finalFeeMinor))
      throw new AppError(422, "The calculated amount is too large.");
    return { actualGrams, finalLineMinor };
  });
  if (!totalGrams) throw new AppError(422, "The total weight must be greater than zero.");
  requirePayable(finalFeeMinor);
  return { lines, finalFeeMinor };
}
