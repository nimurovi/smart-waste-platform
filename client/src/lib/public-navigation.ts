import { dashboards, type Viewer } from "./access";

export const publicLinks = [
  { label: "Home", href: "/" },
  { label: "About Us", href: "/about" },
  { label: "Services", href: "/services" },
  { label: "Categories", href: "/waste-categories" },
] as const;

export const guestLinks = [
  { label: "Login", href: "/login" },
  { label: "Register", href: "/register" },
] as const;

// Pass only the fields the public navbar needs to the client.
export function navbarAccount(viewer: Viewer | null) {
  if (!viewer) return null;

  return {
    name: viewer.name,
    email: viewer.email,
    role: viewer.role,
    photoVersion: viewer.role === "CUSTOMER" ? viewer.photoVersion : undefined,
    dashboardHref: dashboards[viewer.role],
  };
}
