import { fitUpload, UploadProblem } from "./upload-body";

// Public API origin only. Never put any server secret in NEXT_PUBLIC_*.
export const apiOrigin = process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000";
// Browser cookies for Better Auth belong to the page host on Vercel.
// Direct server-side calls continue to use the configured Express origin.
export const authOrigin =
  typeof window !== "undefined" && process.env.NEXT_PUBLIC_SW_AUTH_PROXY === "1"
    ? ""
    : apiOrigin;
export const dashboards = {
  ADMIN: "/admin/dashboard",
  OPERATOR: "/operator/dashboard",
  CUSTOMER: "/dashboard",
} as const;
export type Role = keyof typeof dashboards;
export type Viewer = {
  id: string;
  name: string;
  email: string;
  phone: string;
  role: Role;
  mustChangePassword?: boolean;
  photoVersion?: string;
};
export type Pickup = {
  _id: string;
  requestNumber: string;
  requestStatus: string;
  createdAt: string;
  paymentStatus?: string;
  customerSnapshot?: {name:string; phone:string};
  pickup?: { areaName?: string; address?: string; preferredDate?: string };
  items?: { categoryName?: string; estimatedGrams?: number; actualGrams?: number }[];
};
export type Overview = {
  total: number;
  operatorCount?: number;
  totalPaidMinor?: number;
  recent: Pickup[];
  counts: Record<string, number>;
};

export class AccessError extends Error {
  constructor(public status: number) {
    super("Could not complete the request.");
  }
}

// Only use a relative, local API path. Cookies go to the session endpoint alone.
export async function accessToken(cookie?: string) {
  const res = await fetch(authOrigin + "/api/auth/token", {
    headers: cookie ? { cookie } : {},
    credentials: "include",
    cache: "no-store",
    redirect: "error",
  });
  if (!res.ok) throw new AccessError(res.status);
  const data = await res.json();
  if (!data?.token || typeof data.token !== "string") throw new AccessError(401);
  return data.token as string;
}

export type Envelope<T> = { data: T; meta?: { totalPages: number; total: number } };

export async function privateEnvelope<T>(
  path: string,
  token: string,
  changes?: object,
  method: "GET" | "POST" | "PUT" | "PATCH" | "DELETE" = changes ? "PATCH" : "GET",
): Promise<Envelope<T>> {
  if (!path.startsWith("/") || path.split("?")[0].includes("..")) throw new Error("Invalid API path.");
  if (process.env.NEXT_PUBLIC_SW_COMPACT_UPLOADS === "1" &&
      typeof window !== "undefined" && changes instanceof FormData) {
    try {
      changes = await fitUpload(changes);
    } catch (error) {
      if (error instanceof UploadProblem) throw new AccessError(error.status);
      throw error;
    }
  }
  const res = await fetch(apiOrigin + "/api/v1" + path, {
    method,
    headers: {
      Authorization: "Bearer " + token,
      ...(changes && !(changes instanceof FormData) ? { "Content-Type": "application/json" } : {}),
    },
    ...(changes ? { body: changes instanceof FormData ? changes : JSON.stringify(changes) } : {}),
    cache: "no-store",
    credentials: "omit",
    redirect: "error",
  });
  if (!res.ok) throw new AccessError(res.status);
  return (await res.json()) as Envelope<T>;
}

export async function privateApi<T>(path: string, token: string, changes?: object): Promise<T> {
  return (await privateEnvelope<T>(path, token, changes)).data;
}
