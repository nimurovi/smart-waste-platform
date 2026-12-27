import { PublicPage } from "@/components/public/public-page";
import Link from "next/link";
import { Recycle } from "lucide-react";
import { PickupAction } from "@/components/public/site-header";

import { HomeCategories } from "@/components/home/categories";
import {
  Benefits,
  Process,
  Awareness,
  Questions,
} from "@/components/home/guide";
import { Preparation } from "@/components/home/preparation";
import styles from "@/components/home/home.module.css";

export default function Home() {
  return (
    <PublicPage>
      <main className={styles.home}>
        <section className="sw-hero" aria-labelledby="hero-title">
          <div className="sw-intro">
            <p className="kicker">
              <Recycle size={19} aria-hidden /> Collection &amp; recycling
            </p>
            <h1 id="hero-title">
              A cleaner city
              <br />
              starts{" "}
              <em>
                at home.
                <svg
                  viewBox="0 0 300 18"
                  preserveAspectRatio="none"
                  aria-hidden
                >
                  <path
                    d="M2 15 Q124 -7 297 11 Q302 16 292 15 Q137 7 6 18Z"
                    fill="currentColor"
                  />
                </svg>
              </em>
            </h1>
            <p className="description">
              Schedule a pickup for your home or business, track your collection
              and see how much waste gets recycled.
            </p>
            <div className="home-actions">
              <PickupAction />
              <Link className="btn outline-btn" href="/services">
                Explore Services
              </Link>
            </div>
          </div>
          <div className="sw-scene">
            <div
              className="sw-picture"
              role="img"
              aria-label="Recycling truck on a tree-lined neighborhood street"
            />
            <div className="sw-stamp" aria-hidden>
              <svg viewBox="0 0 110 110">
                <defs>
                  <path
                    id="reuse-ring"
                    d="M55 55m-40 0a40 40 0 1 1 80 0a40 40 0 1 1-80 0"
                  />
                </defs>
                <text>
                  <textPath href="#reuse-ring" textLength="250">
                    REDUCE • REUSE • RECYCLE •{" "}
                  </textPath>
                </text>
              </svg>
              <Recycle size={44} strokeWidth={2.1} />
            </div>
          </div>
        </section>
        <HomeCategories />
        <Benefits />
        <Process />
        <Awareness />
        <Preparation />
        <Questions />
      </main>
    </PublicPage>
  );
}
