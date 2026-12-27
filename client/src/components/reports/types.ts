import type { Overview } from "@/lib/access";

export type Month = { _id: string; count: number };
export type CollectionMonth = Month & { grams: number };
export type Revenue = { _id: string; minor: number };
export type Group = { _id: string | null; name?: string | null; count: number; grams: number };
export type Center = Omit<Group, "grams"> & { recyclableGrams: number; nonRecyclableGrams: number };
export type Report = Overview & {
  collectedGrams: number;
  collections?: CollectionMonth[];
  categories?: Group[];
  customerCount?: number;
  submissions?: Month[];
  revenue?: Revenue[];
  totalRevenueMinor?: number;
  recyclableGrams?: number;
  nonRecyclableGrams?: number;
  areas?: Group[];
  centers?: Center[];
};

const quantity = new Intl.NumberFormat("en-BD", { maximumFractionDigits: 3 });
export const kg = (grams: number) => quantity.format(grams / 1000) + " kg";
export const count = (amount: number) => quantity.format(amount);
export const titles: Record<string, string> = {
  REQUESTED: "Requested",
  APPROVED: "Approved",
  SCHEDULED: "Scheduled",
  COLLECTED: "Collected",
  AWAITING_PAYMENT: "Awaiting payment",
  PAID: "Paid",
  COMPLETED: "Completed",
  REJECTED: "Rejected",
  CANCELLED: "Cancelled",
};
