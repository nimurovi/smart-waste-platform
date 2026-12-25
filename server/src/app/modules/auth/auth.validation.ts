import { z } from "zod";

// Phone number validation

export const phoneSchema = z
  .string()
  .trim()
  .regex(
    /^\+?[0-9]{7,15}$/,
    "Enter 7 to 15 digits, optionally starting with +."
  );

// Customer registration validation

export const registrationSchema = z.object({
  // Full name

  name: z
    .string()
    .trim()
    .min(1, "Full name is required."),

  // Email address

  email: z.email(
    "Enter a valid email address."
  ),

  // Phone number

  phone: phoneSchema,

  // Password

  password: z
    .string()
    .refine(
      (password) => password.trim().length > 0,
      "Password cannot be blank."
    ),
});