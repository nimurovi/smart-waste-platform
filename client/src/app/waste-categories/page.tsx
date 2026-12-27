import { PublicPage } from "@/components/public/public-page";
import "@/components/catalog/catalog.css";
import { Suspense } from "react";
import { Recycle } from "lucide-react";
import { PickupAction } from "@/components/public/site-header";
import { Materials } from "@/components/public/materials";

export const metadata = { title: "Waste categories" };

export default function Page({ searchParams }: PageProps<"/waste-categories">) {
  return (
    <PublicPage>
      <main className="materials sw-list">
        <p className="kicker"><Recycle size={19} aria-hidden />Collection guide</p>
        <h1>Waste categories</h1>
        <p className="description">Check what we collect and the current price per kilogram.</p>
        <PickupAction />
        <Suspense fallback={<p role="status">Loading categories…</p>}>
          <Materials query={searchParams} />
        </Suspense>
      </main>
    </PublicPage>
  );
}
