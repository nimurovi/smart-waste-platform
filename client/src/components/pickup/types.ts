import type { Listing } from "../catalog/types";
export type Options = {
  categories: Listing[];
  areas: Listing[];
  slots: { id: string; label: string; start: number }[];
  today: string;
  hour: number;
};
export type Material = { categoryId: string; estimatedKg: string; note: string; file?: File };
export type Location = {
  areaId: string;
  address: string;
  preferredDate: string;
  preferredSlot: string;
  instructions: string;
};
export type Estimate = {
  review: string;
  estimatedFeeMinor: number;
  items: {
    categoryId: string;
    categoryName: string;
    estimatedGrams: number;
    estimatedLineMinor: number;
    savedUnitPriceMinor: number;
    note?: string;
  }[];
  pickup: Location & { areaName: string; cityOrDistrict: string; preferredSlotLabel: string };
  customerSnapshot: { name: string; phone: string };
};
export type Receipt = { id: string; requestNumber: string; estimatedFeeMinor: number };
