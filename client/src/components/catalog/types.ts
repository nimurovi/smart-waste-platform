import { Layers3, MapPin, Recycle } from "lucide-react";

export const catalogs = {
  categories: {
    title: "Waste categories",
    singular: "category",
    icon: Layers3,
    prompt: "Name or example",
    hint: "Add a material, accepted items and the collection rate.",
  },
  areas: {
    title: "Service areas",
    singular: "area",
    icon: MapPin,
    prompt: "Area, city or district",
    hint: "Add the neighborhoods where your team offers pickups.",
  },
  centers: {
    title: "Recycling centers",
    singular: "center",
    icon: Recycle,
    prompt: "Center, city or district",
    hint: "Add facilities that Operators can select when processing materials.",
  },
};
export type Kind = keyof typeof catalogs;
export const kinds = Object.keys(catalogs) as Kind[];
export type Listing = {
  id: string;
  name: string;
  description?: string;
  imageUrl?: string;
  acceptedExamples?: string[];
  cityOrDistrict?: string;
  pricePerKgMinor?: number;
};
export type Entry = Listing & {
  active: boolean;
  revision: number;
  inUse?: boolean;
  createdAt: string;
  updatedAt: string;
};
export type CatalogData = { all: number; active: number; items: Entry[] };
export function price(minor: number) {
  return (
    "৳" +
    (minor / 100).toLocaleString("en-BD", { minimumFractionDigits: 2, maximumFractionDigits: 2 })
  );
}
