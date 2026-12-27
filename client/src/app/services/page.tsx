import { PublicPage } from "@/components/public/public-page";
import "@/components/catalog/catalog.css";
import { Suspense } from "react";
import { Truck } from "lucide-react";
import { PickupAction } from "@/components/public/site-header";
import { Materials } from "@/components/public/materials";

export const metadata = { title: "Services" };

export default function Page() {
  return (
    <PublicPage>
      <main className="materials sw-list">
        <p className="kicker"><Truck size={19} aria-hidden />Home &amp; business pickups</p>
        <h1>Our services</h1>
        <p className="description">
          Choose one or more materials for a single pickup. We estimate your fee when you book
          and use the weight at collection to calculate the final amount.
        </p>
        <PickupAction />
        <Suspense fallback={<p role="status">Loading services…</p>}>
          <Materials services />
        </Suspense>
      </main>
    </PublicPage>
  );
}
