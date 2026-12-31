"use client";
import { useState } from "react";
import { LogOut } from "lucide-react";
import { authOrigin } from "@/lib/access";

export async function authPost(path: string, body: object) {
  return fetch(authOrigin + "/api/auth/" + path, {
    method: "POST", credentials: "include", cache: "no-store",
    headers: { "Content-Type": "application/json" }, body: JSON.stringify(body),
  });
}

export function Logout() {
  const [state, setState] = useState<"ready" | "busy" | "error">("ready");
  async function logout() {
    setState("busy");
    try {
      const response = await authPost("sign-out", {});
      if (!response.ok && response.status !== 401) throw new Error();
      window.location.replace("/login?loggedOut=1");
    } catch {
      setState("error");
    }
  }
  return <button type="button" className="logout" onClick={logout} disabled={state === "busy"}>
    <LogOut size={18} /> {state === "busy" ? "Logging out…" : state === "error" ? "Retry logout" : "Log out"}
  </button>;
}
