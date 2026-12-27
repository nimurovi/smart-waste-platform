import { Suspense } from "react";
import Link from "next/link";
import { ArrowRight, ArrowUpRight } from "lucide-react";
import { categoryHref, publicCategories } from "@/lib/public-categories";
import { CategoryImage } from "./category-image";
import s from "./home.module.css";

function LoadingCards() {
  return (
    <div className={s.cards} role="status">
      <span className="sr-only">Loading waste categories…</span>
      {[1, 2, 3].map((i) => (
        <div className={s.skeleton} aria-hidden key={i} />
      ))}
    </div>
  );
}

async function Cards() {
  const items = await publicCategories();
  if (!items)
    return (
      <p role="alert" className={s.message}>
        We couldn’t load the categories. <a href="?">Try again</a>
      </p>
    );
  if (!items.length)
    return (
      <p role="status" className={s.message}>
        No categories are available for pickup right now. Please check back
        later.
      </p>
    );
  return (
    <div className={s.cards}>
      {items.map((item) => (
        <article key={item.id} className={s.card}>
          <CategoryImage src={item.imageUrl} name={item.name} />
          <div className={s.body}>
            <h3>{item.name}</h3>
            <p>
              {item.description?.trim() ||
                "Check which items you can include in this category."}
            </p>
            <Link
              className={s.link}
              href={categoryHref(item.id)}
              prefetch={false}
              aria-label={"Learn More about " + item.name}
            >
              Learn More <ArrowUpRight aria-hidden size={18} />
            </Link>
          </div>
        </article>
      ))}
    </div>
  );
}

export function HomeCategories() {
  return (
    <section
      className={s.band}
      id="categories"
      aria-labelledby="category-title"
    >
      <div className={s.wrap}>
        <div className={s.heading}>
          <div>
            <p className={s.eyebrow}>Waste categories</p>
            <h2 id="category-title">What we collect</h2>
          </div>
          <Link className={s.link} href="/waste-categories">
            View all categories <ArrowRight aria-hidden size={18} />
          </Link>
        </div>
        <Suspense fallback={<LoadingCards />}>
          <Cards />
        </Suspense>
      </div>
    </section>
  );
}
