import Link from "next/link";
import { Leaf } from "lucide-react";

export function Brand() {
  return <Link className="brand" href="/" aria-label="Smart Waste home">
    <span className="mark"><Leaf size={25} strokeWidth={2.3} /></span>
    <span>Smart<span className="brand-accent">Waste</span></span>
  </Link>;
}

export function Entrance({ children }: { children: React.ReactNode }) {
  return <main className="entrance">
    <div className="entry-content">
      <Brand />
      <div className="entry-center">{children}</div>
      <footer>© 2026 Smart Waste</footer>
    </div>
    <div className="art" role="img" aria-label="Recycling truck on a tree-lined neighborhood street" />
  </main>;
}

export function Waiting() {
  return <div className="waiting" role="status"><span className="loading loading-spinner" /> Loading your account…</div>;
}
