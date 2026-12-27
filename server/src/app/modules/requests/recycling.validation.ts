import { z } from "zod";
import { baseQuerySchema } from "../../validations/query.validation.js";
import { grams } from "./request.validation.js";

export const recyclingQuery = baseQuerySchema
  .pick({ page: true, limit: true, sortOrder: true, search: true })
  .extend({
    status: z.enum(["PAID", "COMPLETED"]).default("PAID"),
  });
const version = z.number().int().nonnegative();
const id = z.string().regex(/^[a-f0-9]{24}$/);
const kg = z
  .string()
  .trim()
  .regex(/^\d{1,5}(?:\.\d{1,3})?$/)
  .transform(grams);
export const sortingCommand = z.discriminatedUnion("action", [
  z.strictObject({
    action: z.literal("process"),
    version,
    categoryId: id,
    recyclableKg: kg,
    nonRecyclableKg: kg,
    centerId: id.optional(),
    notes: z.string().trim().max(600).optional(),
  }),
  z.strictObject({ action: z.literal("complete"), version }),
]);
export type SortingCommand = z.output<typeof sortingCommand>;

export function balanced(actual: unknown, recyclable: unknown, other: unknown) {
  return (
    typeof actual === "number" &&
    typeof recyclable === "number" &&
    typeof other === "number" &&
    [actual, recyclable, other].every((n) => Number.isSafeInteger(n) && n >= 0) &&
    recyclable + other === actual
  );
}
