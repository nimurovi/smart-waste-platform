import { z } from "zod";
import AppError from "../../errors/AppError.js";

const id = z.string().regex(/^[a-f0-9]{24}$/);
const weight = z
  .string()
  .trim()
  .regex(/^\d{1,5}(?:\.\d{1,3})?$/)
  .refine((s) => Number(s) > 0);
const note = z.string().trim().max(600).optional();
const day = z.iso.date();
export const slots = [
  { id: "morning", label: "Morning · 8 am – 12 pm", start: 8 },
  { id: "afternoon", label: "Afternoon · 12 pm – 4 pm", start: 12 },
  { id: "evening", label: "Evening · 4 pm – 7 pm", start: 16 },
];
export function localClock(now = new Date()) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Dhaka",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    hourCycle: "h23",
  }).formatToParts(now);
  const field = (name: string) => parts.find((p) => p.type === name)!.value;
  return {
    today: [field("year"), field("month"), field("day")].join("-"),
    hour: Number(field("hour")),
  };
}
const slotId = z.enum(["morning", "afternoon", "evening"]);
export const scheduleSchema = z.strictObject({
  confirmedDate: day,
  confirmedSlot: slotId,
  version: z.number().int().nonnegative(),
});
export type Schedule = z.infer<typeof scheduleSchema>;

export const draftSchema = z.strictObject({
  items: z
    .array(z.strictObject({ categoryId: id, estimatedKg: weight, note }))
    .min(1)
    .max(50)
    .refine((items) => new Set(items.map((i) => i.categoryId)).size === items.length),
  pickup: z.strictObject({
    areaId: id,
    address: z.string().trim().min(1).max(400),
    preferredDate: day,
    preferredSlot: slotId,
    instructions: note,
  }),
});
export type Draft = z.infer<typeof draftSchema>;
export const submissionSchema = z.strictObject({
  draft: draftSchema,
  review: z.string().regex(/^[a-f0-9]{64}$/),
  submissionId: z.uuid(),
});
export type Submission = z.infer<typeof submissionSchema>;
export function checkSlot(pickup: Draft["pickup"]) {
  return futureSlot(pickup.preferredDate, pickup.preferredSlot);
}

export function futureSlot(date: string, id: string, now = new Date()) {
  const { today, hour } = localClock(now);
  const slot = slots.find((s) => s.id === id);
  if (!slot || date < today || (date === today && slot.start <= hour)) {
    throw new AppError(422, "Choose a future pickup slot in Dhaka time.");
  }
  return slot.label;
}
export function grams(kg: string) {
  const [whole, fraction = ""] = kg.split(".");
  return Number(whole) * 1000 + Number(fraction.padEnd(3, "0"));
}
export function lineFee(estimatedGrams: number, rate: number) {
  return Number((BigInt(estimatedGrams) * BigInt(rate) + 500n) / 1000n);
}
