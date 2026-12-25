import { z } from "zod";

import { registrationSchema } from "../auth/auth.validation.js";

// Reuse existing authentication validation rules
const fields = registrationSchema.shape;

// Initial Admin creation validation
export const seedAdminSchema = z.strictObject({
  name: fields.name,

  email: z.string().trim().toLowerCase().pipe(fields.email),

  phone: fields.phone,

  password: fields.password.pipe(
    z
      .string()
      .max(128, "Admin password must be at most 128 characters.")
      .refine(
        (value) => Array.from(value).length >= 15,
        "Admin password must contain at least 15 characters."
      )
  ),
});

// TypeScript type for validated Admin information
export type SeedAdminInput = z.infer<typeof seedAdminSchema>;