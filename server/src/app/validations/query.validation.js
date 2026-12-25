import { z } from "zod";
const positiveInteger = z
    .string()
    .regex(/^[1-9]\d*$/, "Must be a positive integer")
    .transform(Number)
    .pipe(z.number().int().positive());
export const baseQuerySchema = z.strictObject({
    search: z.string().trim().max(100).optional(),
    page: positiveInteger
        .pipe(z.number().max(100000))
        .default(1),
    limit: positiveInteger
        .pipe(z.number().max(100))
        .default(10),
    sortBy: z
        .enum(["createdAt", "updatedAt"])
        .default("createdAt"),
    sortOrder: z.enum(["asc", "desc"]).default("desc"),
});
//# sourceMappingURL=query.validation.js.map