import "server-only";
import { cache } from "react";
import type { Listing } from "@/components/catalog/types";
import { apiOrigin } from "./access";

// The public Express endpoint only returns active categories. Share a single
// result between cards and footer links for this render, never across requests.
export const publicCategories = cache(async (): Promise<Listing[] | null> => {
  try {
    const response = await fetch(apiOrigin + "/api/v1/catalog/categories", {
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.timeout(6000),
    });
    if (!response.ok) return null;
    const { data } = await response.json();
    if (!Array.isArray(data)) return null;
    return data.filter(
      (item) =>
        item?.active !== false &&
        typeof item?.id === "string" &&
        item.id.trim() &&
        typeof item.name === "string" &&
        item.name.trim(),
    );
  } catch {
    return null;
  }
});

export function categoryHref(id: string) {
  return "/waste-categories?category=" + encodeURIComponent(id);
}
