import "@/components/catalog/catalog.css";
import { Suspense } from "react";
import Image from "next/image";
import Link from "next/link";
import { ArrowLeft, Recycle } from "lucide-react";
import { Brand } from "@/components/brand";
import { price, type Listing } from "@/components/catalog/types";
import { apiOrigin } from "@/lib/access";

export const metadata = { title: "Waste categories" };

async function Materials() {
  let materials: Listing[];
  try {
    const response = await fetch(apiOrigin + "/api/v1/catalog/categories", {
      cache: "no-store",
      redirect: "error",
    });
    if (!response.ok) throw new Error();
    const { data } = await response.json();
    if (!Array.isArray(data)) throw new Error();
    materials = data;
  } catch {
    return (
      <p className="notice bad" role="alert">
        We couldn’t load the categories. Please refresh the page to try again.
      </p>
    );
  }
  if (!materials.length)
    return <p className="panel">No categories are available for pickup yet.</p>;
  return (
    <section className="material-grid" aria-label="Available waste categories">
      {materials.map((item) => (
        <article key={item.id}>
          {item.imageUrl && (
            <Image src={item.imageUrl} alt={item.name} width={490} height={280} unoptimized />
          )}
          <div>
            <h2>{item.name}</h2>
            {item.pricePerKgMinor !== undefined && (
              <p className="catalog-rate">{price(item.pricePerKgMinor)} per kg</p>
            )}
            <p className="catalog-copy">{item.description}</p>
            <details>
              <summary>Accepted waste examples</summary>
              <ul className="catalog-tags">
                {item.acceptedExamples?.map((s) => (
                  <li key={s}>{s}</li>
                ))}
              </ul>
            </details>
          </div>
        </article>
      ))}
    </section>
  );
}

export default function Page() {
  return (
    <main className="materials">
      <header className="catalog-head">
        <Brand />
        <Link className="catalog-link" href="/">
          <ArrowLeft size={17} />
          Home
        </Link>
      </header>
      <p className="kicker">
        <Recycle size={19} />
        Collection guide
      </p>
      <h1>Waste categories</h1>
      <p className="description">Check what we collect and the current price per kilogram.</p>
      <Link className="btn primary" href="/dashboard/request-pickup">
        Request Pickup
      </Link>
      <Suspense fallback={<p role="status">Loading categories…</p>}>
        <Materials />
      </Suspense>
    </main>
  );
}
