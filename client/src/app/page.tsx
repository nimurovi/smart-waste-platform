import Link from "next/link";
import { Recycle } from "lucide-react";
import { PickupAction, SiteHeader } from "@/components/public/site-header";

export default function Home() {
  return (
    <div className="sw-public">
      <SiteHeader />
      <main className="sw-hero">
        <div className="sw-intro">
          <p className="kicker"><Recycle size={19} aria-hidden /> Collection &amp; recycling</p>
          <h1>A cleaner city<br />starts <em>at home.<svg viewBox="0 0 300 18" preserveAspectRatio="none" aria-hidden>
            <path d="M2 15 Q124 -7 297 11 Q302 16 292 15 Q137 7 6 18Z" fill="currentColor" />
          </svg></em></h1>
          <p className="description">
            Schedule a pickup for your home or business, track your collection and see how much waste gets recycled.
          </p>
          <div className="home-actions">
            <PickupAction />
            <Link className="btn outline-btn" href="/services">Explore Services</Link>
          </div>
        </div>
        <div className="sw-scene">
          <div className="sw-picture" role="img" aria-label="Recycling truck on a tree-lined neighborhood street" />
          <div className="sw-stamp" aria-hidden>
            <svg viewBox="0 0 110 110">
              <defs><path id="reuse-ring" d="M55 55m-40 0a40 40 0 1 1 80 0a40 40 0 1 1-80 0" /></defs>
              <text><textPath href="#reuse-ring" textLength="250">REDUCE • REUSE • RECYCLE • </textPath></text>
            </svg>
            <Recycle size={44} strokeWidth={2.1} />
          </div>
        </div>
      </main>
      <footer className="sw-credit">© 2026 Smart Waste</footer>
    </div>
  );
}
