import Image from "next/image";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { price, type Listing } from "@/components/catalog/types";
import { apiOrigin } from "@/lib/access";

export async function Materials({ services = false }: { services?: boolean }) {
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
    <section className="material-grid" aria-label={services ? "Collection services" : "Available waste categories"}>
      {materials.map((item) => (
        <article key={item.id}>
          {item.imageUrl && (
            <Image src={item.imageUrl} alt={item.name} width={490} height={280} unoptimized />
          )}
          <div>
            <h2>{item.name}{services && " collection"}</h2>
            {item.pricePerKgMinor !== undefined && (
              <p className="catalog-rate">{price(item.pricePerKgMinor)} per kg</p>
            )}
            <p className="catalog-copy">{item.description}</p>
            {services ? (
              <Link className="catalog-link" href="/waste-categories">Check accepted examples <ArrowRight size={16} aria-hidden /></Link>
            ) : (
            <details>
              <summary>Accepted waste examples</summary>
              <ul className="catalog-tags">
                {item.acceptedExamples?.map((s) => (
                  <li key={s}>{s}</li>
                ))}
              </ul>
            </details>
            )}
          </div>
        </article>
      ))}
    </section>
  );
}
