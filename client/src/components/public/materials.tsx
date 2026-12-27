import Image from "next/image";
import { price } from "@/components/catalog/types";
import { publicCategories } from "@/lib/public-categories";

type Props = {
  query?: Promise<Record<string, string | string[] | undefined>>;
};

export async function Materials({ query }: Props) {
  const [materials, params] = await Promise.all([publicCategories(), query]);
  if (!materials) {
    return (
      <p className="notice bad" role="alert">
        We couldn’t load the categories. Please refresh the page to try again.
      </p>
    );
  }
  if (!materials.length)
    return <p className="panel">No categories are available for pickup yet.</p>;
  const wanted = params?.category;
  const selected = materials.find((item) => item.id === wanted);
  const ordered = selected
    ? [selected, ...materials.filter((item) => item !== selected)]
    : materials;
  return (
    <>
      {wanted && !selected && (
        <p role="status" className="notice">
          That category is no longer available. Here are the current options.
        </p>
      )}
      <section
        className="material-grid"
        aria-label="Available waste categories"
      >
        {ordered.map((item) => (
          <article
            key={item.id}
            className={selected === item ? "sw-picked" : undefined}
          >
            {item.imageUrl && (
              <Image
                src={item.imageUrl}
                alt={item.name}
                width={490}
                height={280}
                unoptimized
              />
            )}
            <div>
              <h2>{item.name}</h2>
              {item.pricePerKgMinor !== undefined && (
                <p className="catalog-rate">
                  {price(item.pricePerKgMinor)} per kg
                </p>
              )}
              <p className="catalog-copy">{item.description}</p>
              <details open={selected === item}>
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
    </>
  );
}
