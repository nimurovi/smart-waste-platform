import { z } from "zod";
import { baseQuerySchema } from "../../validations/query.validation.js";
import type { Kind } from "./catalog.model.js";

const text = z
  .string()
  .trim()
  .min(1)
  .max(100)
  .transform((s) => s.replace(/\s+/g, " "));
const description = z
  .string()
  .transform((s) => s.replaceAll("\r\n", "\n"))
  .pipe(z.string().trim().min(1).max(600));
const active = z.union([z.boolean(), z.enum(["true", "false"]).transform((v) => v === "true")]);
const common = { name: text, active };
const revision = z
  .union([
    z.number(),
    z
      .string()
      .regex(/^[1-9]\d*$/)
      .transform(Number),
  ])
  .pipe(z.number().int().positive());
export const versionOnly = z.strictObject({ revision });
export const statusInput = z.strictObject({ revision, active });

// Convert decimal text exactly. No multiplication of fractional currency.
const price = z
  .string()
  .trim()
  .regex(/^\d{1,8}(?:\.\d{1,2})?$/)
  .transform((value) => {
    const [whole, fraction = ""] = value.split(".");
    return Number(whole) * 100 + Number(fraction.padEnd(2, "0"));
  })
  .refine((minor) => minor > 0, "Enter a positive price per kg.");
const examples = z
  .string()
  .max(1638)
  .transform((value) =>
    value
      .split(/[,\n]/)
      .map((v) => v.trim())
      .filter(Boolean),
  )
  .pipe(z.array(z.string().min(1).max(80)).min(1).max(20))
  .refine(
    (items) => new Set(items.map((s) => s.toLowerCase())).size === items.length,
    "Examples must be distinct.",
  );

const schemas = {
  categories: z.strictObject({
    ...common,
    description,
    pricePerKg: price,
    acceptedExamples: examples,
  }),
  areas: z.strictObject({ ...common, description, cityOrDistrict: text }),
  centers: z.strictObject({
    ...common,
    cityOrDistrict: text.optional(),
    description: description.optional(),
  }),
};

export function parseEntry(kind: Kind, input: unknown, edit: boolean) {
  const fields = edit
    ? schemas[kind].extend({ revision }).parse(input)
    : schemas[kind].parse(input);
  const { revision: version, ...values } = { revision: undefined as number | undefined, ...fields };
  const place = kind !== "categories" && "cityOrDistrict" in values ? values.cityOrDistrict : "";
  const nameKey = JSON.stringify([values.name, place || ""])
    .normalize("NFKC")
    .toLowerCase();
  if ("pricePerKg" in values) {
    const { pricePerKg, ...data } = values;
    return { version, data: { ...data, nameKey, pricePerKgMinor: pricePerKg } };
  }
  return { version, data: { ...values, nameKey } };
}

export const directoryQuery = baseQuerySchema.extend({
  status: z.enum(["active", "inactive"]).optional(),
  sortBy: z.enum(["name", "createdAt", "pricePerKgMinor"]).default("createdAt"),
});
