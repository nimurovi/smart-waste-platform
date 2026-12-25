import { z } from "zod";

import { phoneSchema } from "./auth.validation.js";

// Check whether a customer has a valid phone number
const hasValidPhone = (phone: unknown): boolean => {
  return phoneSchema.safeParse(phone).success;
};

// Validate the customer's phone before requesting pickup
const pickupPhoneSchema = z.object({
  phone: phoneSchema,
});

const requirePickupPhone = (phone: unknown): string => {
  const result = pickupPhoneSchema.parse({ phone });

  return result.phone;
};

export const AuthHelper = {
  hasValidPhone,
  requirePickupPhone,
};