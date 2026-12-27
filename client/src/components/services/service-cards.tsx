import Link from "next/link";
import { ArrowUpRight, CloudOff, PackageOpen } from "lucide-react";
import { price } from "@/components/catalog/types";
import { CategoryImage } from "@/components/home/category-image";
import { categoryHref, publicCategories } from "@/lib/public-categories";
import s from "./services.module.css";

export function ServiceLoading() {
  return (
    <div role="status" className={s.grid}>
      <span className="sr-only">Loading services…</span>
      {[1, 2, 3].map((id) => (
        <div key={id} className={s.skeleton} aria-hidden />
      ))}
    </div>
  );
}

export async function ServiceCards() {
  const items = await publicCategories();
  if (!items)
    return (
      <div className={s.notice} role="alert">
        <CloudOff aria-hidden />
        <p>We couldn’t load the collection services. Please try again.</p>
        <a className={s.link} href="?">
          Try again
        </a>
      </div>
    );
  if (!items.length)
    return (
      <div className={s.notice} role="status">
        <PackageOpen aria-hidden />
        <p>
          No collection services are available right now. Please check back
          later.
        </p>
      </div>
    );
  return (
    <div className={s.grid}>
      {items.map((item) => (
        <article key={item.id} className={s.card}>
          <div className={s.visual}>
            <CategoryImage src={item.imageUrl} name={item.name} />
          </div>
          <div className={s.content}>
            {item.pricePerKgMinor !== undefined && (
              <p className={s.rate}>{price(item.pricePerKgMinor)} per kg</p>
            )}
            <h3>{item.name} collection</h3>
            <p className={s.description}>
              {item.description?.trim() ||
                "Check the accepted examples before adding this material to your pickup."}
            </p>
            <Link
              className={s.link}
              href={categoryHref(item.id)}
              prefetch={false}
              aria-label={"Check accepted examples for " + item.name}
            >
              Check accepted examples <ArrowUpRight size={18} aria-hidden />
            </Link>
          </div>
        </article>
      ))}
    </div>
  );
}
