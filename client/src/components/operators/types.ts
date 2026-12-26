import type { Pickup } from "@/lib/access";

export const path = "/admin/operators";
export type Operator = {
  id: string;
  name: string;
  phone: string;
  email: string;
  isActive: boolean;
  pendingSetup: boolean;
  createdAt: string;
};
export type Directory = { operators: Operator[]; all: number; active: number };
export type Detail = Operator & {
  photoUrl: string | null;
  hasHistory: boolean;
  counts: Record<string, number>;
  collectedGrams: number;
  records: Pickup[];
};

export function initials(name: string) {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((word) => word[0])
    .join("")
    .toUpperCase();
}
