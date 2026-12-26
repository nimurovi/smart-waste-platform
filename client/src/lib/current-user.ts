import "server-only";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { AccessError, accessToken, dashboards, privateApi, type Viewer, type Role } from "./access";

// This read is request-scoped. Never serialize the session cookie or JWT into page props.
export async function currentUser() {
  const header = (await headers()).get("cookie") || "";
  const cookie = header.split(/;\s*/).filter(pair =>
    /^(?:__Secure-)?better-auth\.session_token=/.test(pair)
  ).join("; ");
  if (!cookie) return null;
  try {
    const token = await accessToken(cookie);
    const viewer = await privateApi<Viewer>("/me", token);
    if (!Object.hasOwn(dashboards, viewer.role)) throw new AccessError(403);
    return { viewer, token };
  } catch (error) {
    if (error instanceof AccessError && error.status === 401) return null;
    if (error instanceof AccessError && error.status === 403) redirect("/access-denied");
    throw error;
  }
}

export async function requireUser(role?: Role) {
  const session = await currentUser();
  if (!session) redirect("/login");
  if (role && session.viewer.role !== role) redirect("/access-denied");
  return session;
}
