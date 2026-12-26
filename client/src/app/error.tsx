"use client";
import { Brand } from "@/components/brand";
export default function ErrorPage() {
  return <main className="fallback"><Brand /><h1>Connection interrupted</h1>
    <p>We couldn’t open this page. Check your connection and try again.</p>
    <button className="btn primary" onClick={() => window.location.reload()}>Try again</button>
  </main>;
}
