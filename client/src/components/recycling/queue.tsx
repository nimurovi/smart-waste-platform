import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowUpRight, Recycle, Search } from "lucide-react";
import { AccessError, privateEnvelope } from "@/lib/access";

type Entry = {
  _id: string;
  requestNumber: string;
  area?: string;
  paidAt: string;
  completedAt?: string;
  items: { categoryName: string; actualGrams: number; processingStatus: string }[];
};
const base = "/operator/recycling";
const date = new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeZone: "Asia/Dhaka" });
export async function RecyclingQueue({ token, query }: { token: string; query: URLSearchParams }) {
  const done = query.get("status") === "COMPLETED";
  const status = done ? "COMPLETED" : "PAID";
  query.set("status", status);

  const { data, meta } = await privateEnvelope<Entry[]>(base + "?limit=8&" + query, token)
    .catch((error: unknown) => {
      if (error instanceof AccessError && error.status === 401) redirect("/login");
      if (error instanceof AccessError && error.status === 403) redirect("/access-denied");
      throw error;
    });
  const page = Number(query.get("page") ?? "1");
  const pages = Math.max(meta?.totalPages ?? 0, 1);
  function link(index: number, tab = status) {
    const q = new URLSearchParams(query);
    q.set("page", String(index));
    q.set("status", tab);
    return base + "?" + q;
  }
  if (page > pages) redirect(link(pages));
  return (
    <section className="panel assignments sorting-queue">
      <div className="review-top">
        <nav aria-label="Recycling status" className="sorting-tabs">
          <Link aria-current={!done ? "page" : undefined} href={link(1, "PAID")}>
            To process
          </Link>
          <Link aria-current={done ? "page" : undefined} href={link(1, "COMPLETED")}>
            Completed
          </Link>
        </nav>
        <strong>
          {meta?.total ?? 0} {meta?.total === 1 ? "pickup" : "pickups"}
        </strong>
      </div>
      <form className="filters" method="get" action={base} key={query.toString()}>
        <input type="hidden" name="status" value={status} />
        <label className="field">
          <Search />
          <input
            aria-label="Find a pickup"
            name="search"
            type="search"
            maxLength={100}
            defaultValue={query.get("search") ?? ""}
            placeholder="Number, area or material"
          />
        </label>
        <select
          name="sortOrder"
          aria-label={done ? "Completion date" : "Payment date"}
          defaultValue={query.get("sortOrder") ?? "desc"}
        >
          <option value="desc">Newest first</option>
          <option value="asc">Oldest first</option>
        </select>
        <button className="btn primary">Search</button>
        {query.has("search") && (
          <Link className="catalog-link" href={base + "?status=" + status}>
            Clear
          </Link>
        )}
      </form>
      {data.length === 0 ? (
        <div className="empty">
          <Recycle size={38} />
          <h3>
            {query.has("search")
              ? "No matching pickups"
              : done
                ? "No completed pickups yet"
                : "No pickups ready for sorting"}
          </h3>
          <p>
            {query.has("search")
              ? "Try another request number, area or material."
              : done
                ? "Completed pickups and their sorting records will appear here."
                : "Assigned pickups appear here after payment is verified."}
          </p>
        </div>
      ) : (
        <div className="assignment-grid">
          {data.map((r) => {
            const n = r.items.filter((i) => i.processingStatus === "PROCESSED").length;
            const ready = n === r.items.length;
            return (
              <Link
                key={r._id}
                prefetch={false}
                className="assignment-card"
                href={"/operator/requests/" + r._id + "?from=recycling&" + query}
              >
                <div className="review-top">
                  <strong>{r.requestNumber}</strong>
                  <span className="pickup-badge">
                    {done ? "Completed" : ready ? "Ready to complete" : "Paid"}
                  </span>
                </div>
                <h3>
                  {r.area || "Pickup"} · {r.items.reduce((sum, i) => sum + i.actualGrams, 0) / 1000}{" "}
                  kg
                </h3>
                <div className="assignment-tags">
                  {r.items.map((item, i) => (
                    <span key={i}>
                      {item.categoryName} · {item.actualGrams / 1000} kg
                    </span>
                  ))}
                </div>
                <div className="sorting-progress">
                  {n} of {r.items.length} processed
                  <progress aria-label="Materials processed" max={r.items.length} value={n} />
                </div>
                <div className="review-top assignment-bottom">
                  <small>
                    {done ? "Completed" : "Paid"} ·{" "}
                    {date.format(new Date(r.completedAt ?? r.paidAt))}
                  </small>
                  <span className="catalog-link">
                    {done ? "View summary" : ready ? "Review pickup" : "Sort materials"}{" "}
                    <ArrowUpRight size={16} />
                  </span>
                </div>
              </Link>
            );
          })}
        </div>
      )}
      {pages > 1 && (
        <div className="pagination">
          {page > 1 && (
            <Link className="btn outline-btn" href={link(page - 1)}>
              Previous
            </Link>
          )}
          Page {page} of {pages}
          {page < pages && (
            <Link className="btn outline-btn" href={link(page + 1)}>
              Next
            </Link>
          )}
        </div>
      )}
    </section>
  );
}
