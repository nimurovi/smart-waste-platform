"use client";

import { Recovery } from "@/components/feedback/recovery";

export default function GlobalError({ error }: { error: Error & { digest?: string } }) {
  return (
    <html lang="en">
      <head><title>Page unavailable | SmartWaste</title></head>
      <body style={{ margin: 0 }}>
        <Recovery serverError={Boolean(error?.digest)} />
      </body>
    </html>
  );
}
