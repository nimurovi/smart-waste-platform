import { z } from "zod";
import { registrationSchema } from "../auth/auth.validation.js";
import { baseQuerySchema } from "../../validations/query.validation.js";

const fields = registrationSchema.shape;
const password = fields.password.pipe(
  z
    .string()
    .max(128)
    .refine((value) => Array.from(value.trim()).length >= 15, "Use at least 15 characters."),
);

export const editOperator = z.strictObject({
  name: fields.name.max(100),
  phone: fields.phone,
});
export const createOperator = editOperator.extend({
  email: z.string().trim().toLowerCase().max(254).pipe(fields.email),
  password,
});
export const changePassword = z
  .strictObject({
    currentPassword: z.string().min(1).max(128),
    newPassword: password,
  })
  .refine(
    (v) => v.currentPassword.normalize("NFKC") !== v.newPassword.normalize("NFKC"),
    "Choose a different password.",
  );
export const changeStatus = z.strictObject({ isActive: z.boolean() });
export const pageQuery = baseQuerySchema.pick({ page: true, limit: true });
export const listQuery = baseQuerySchema.extend({
  sortBy: z.enum(["name", "createdAt"]).default("createdAt"),
  status: z.enum(["active", "inactive"]).optional(),
});
export type NewOperator = z.infer<typeof createOperator>;
export type OperatorEdit = z.infer<typeof editOperator>;
export type PasswordChange = z.infer<typeof changePassword>;
