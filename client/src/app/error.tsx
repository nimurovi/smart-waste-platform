"use client";

import { Recovery } from "@/components/feedback/recovery";

export default function ErrorPage({ error }: { error: Error & { digest?: string } }) {
  return <Recovery serverError={Boolean(error?.digest)} />;
}
