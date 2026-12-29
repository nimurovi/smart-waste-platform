"use client";

import { Leaf } from "lucide-react";
import styles from "./recovery.module.css";

export function Recovery({ serverError }: { serverError: boolean }) {
  return (
    <main className={styles.recovery}>
      <section aria-labelledby="recovery-title">
        <div className={styles.brand}>
          <Leaf size={23} aria-hidden="true" /> SmartWaste
        </div>
        <div role="alert">
          <p className={styles.label}>{serverError ? "500 · Server error" : "Page unavailable"}</p>
          <h1 id="recovery-title">We couldn’t load this page</h1>
          <p>Try reloading the page. If it still won’t open, return home and try again later.</p>
        </div>
        <div className={styles.actions}>
          <button type="button" onClick={() => window.location.reload()}>Try again</button>
          {/* A full navigation also works if the root layout failed. */}
          {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
          <a href="/">Return home</a>
        </div>
      </section>
    </main>
  );
}
