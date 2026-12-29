"use client";

import Image from "next/image";
import { useEffect, useState } from "react";
import { accessToken, apiOrigin } from "@/lib/access";

// Share only an in-flight request between the menu and profile card.
// No image, session or token is persisted in browser storage.
const pending = new Map<string, Promise<Blob>>();
function thumbnail(version: string) {
  const existing = pending.get(version);
  if (existing) return existing;
  const request = accessToken()
    .then(async (token) => {
      const response = await fetch(
        apiOrigin + "/api/v1/me/photo?version=" + encodeURIComponent(version),
        {
          headers: { Authorization: "Bearer " + token },
          credentials: "omit",
          cache: "no-store",
          redirect: "error",
          signal: AbortSignal.timeout(15000),
        },
      );
      if (!response.ok || response.headers.get("content-type") !== "image/jpeg") throw new Error();
      return response.blob();
    })
    .finally(() => pending.delete(version));
  pending.set(version, request);
  return request;
}

function SavedPhoto({ version, initial }: { version: string; initial: string }) {
  const [src, setSrc] = useState("");
  useEffect(() => {
    let disposed = false;
    let url = "";
    thumbnail(version)
      .then((image) => {
        if (disposed) return;
        url = URL.createObjectURL(image);
        setSrc(url);
      })
      .catch(() => {
        /* Keep the initial when storage is unavailable. */
      });
    return () => {
      disposed = true;
      if (url) URL.revokeObjectURL(url);
    };
  }, [version]);
  if (!src) return initial;
  return (
    <Image
      unoptimized
      src={src}
      width={256}
      height={256}
      alt=""
      onError={() => setSrc("")}
      style={{ width: "100%", height: "100%", borderRadius: "50%", objectFit: "cover" }}
    />
  );
}

export function AccountAvatar({ name, version }: { name: string; version: string | undefined }) {
  const initial = Array.from(name.trim())[0]?.toUpperCase() || "U";
  return version ? <SavedPhoto key={version} version={version} initial={initial} /> : initial;
}
