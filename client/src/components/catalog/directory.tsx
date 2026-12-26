import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowUpRight, Search } from "lucide-react";
import { AccessError, privateEnvelope } from "@/lib/access";
import { catalogs, type CatalogData, type Kind } from "./types";
import { CatalogActions } from "./actions";

const messages = {
  created: "Entry created.",
  edited: "Changes saved.",
  activated: "Entry activated.",
  deactivated: "Entry deactivated. Existing records are unchanged.",
  deleted: "Unused entry deleted.",
};

export async function CatalogDirectory({
  token,
  kind,
  params,
}: {
  token: string;
  kind: Kind;
  params: Record<string, string | string[] | undefined>;
}) {
  const path = "/admin/" + kind;
  const { icon: Icon, prompt } = catalogs[kind];
  const category = kind === "categories";
  const search = typeof params.search === "string" ? params.search.trim().slice(0, 100) : "";
  const status = params.status === "active" || params.status === "inactive" ? params.status : "";
  const orders: Record<string, string> = {
    new: "Newest first",
    old: "Oldest first",
    az: "Name A–Z",
    za: "Name Z–A",
    ...(category ? { low: "Price low to high", high: "Price high to low" } : {}),
  };
  const sort =
    typeof params.sort === "string" && Object.hasOwn(orders, params.sort) ? params.sort : "new";
  const note =
    typeof params.note === "string" && Object.hasOwn(messages, params.note)
      ? messages[params.note as keyof typeof messages]
      : "";
  const page =
    typeof params.page === "string" && /^[1-9]\d{0,4}$/.test(params.page) ? Number(params.page) : 1;
  const query = new URLSearchParams({
    page: String(page),
    limit: "8",
    sortBy: ["low", "high"].includes(sort)
      ? "pricePerKgMinor"
      : ["az", "za"].includes(sort)
        ? "name"
        : "createdAt",
    sortOrder: ["old", "az", "low"].includes(sort) ? "asc" : "desc",
  });
  if (search) query.set("search", search);
  if (status) query.set("status", status);
  let response;
  try {
    response = await privateEnvelope<CatalogData>(path + "?" + query, token);
  } catch (error) {
    if (error instanceof AccessError && error.status === 401) redirect("/login");
    if (error instanceof AccessError && error.status === 403) redirect("/access-denied");
    throw error;
  }
  const { all, active, items } = response.data;
  const pages = Math.max(1, response.meta?.totalPages ?? 1);
  const total = response.meta?.total ?? 0;
  const href = (index: number) =>
    path + "?" + new URLSearchParams({ page: String(index), status, search, sort });
  if (page > pages) redirect(href(pages));
  return (
    <section className="catalog-admin">
      {note && (
        <p role="status" className="notice">
          {note}
        </p>
      )}
      <div className="team-banner">
        <div className="team-totals">
          <div>
            <span>
              <Icon size={18} />
              Total
            </span>
            <b>{all}</b>
          </div>
          <div>
            <span>Active</span>
            <b>{active}</b>
          </div>
          <div>
            <span>Inactive</span>
            <b>{all - active}</b>
          </div>
        </div>
        <CatalogActions kind={kind} />
      </div>
      <div className="panel">
        <header className="catalog-head">
          <h2>
            {category
              ? "Materials and pricing"
              : kind === "areas"
                ? "Collection coverage"
                : "Processing facilities"}
          </h2>
          {category && (
            <Link className="catalog-link" href="/waste-categories">
              Public view <ArrowUpRight size={17} />
            </Link>
          )}
        </header>
        <form key={href(page)} className="filters" action={path} method="get">
          <label className="field">
            <Search />
            <input
              name="search"
              aria-label="Search"
              type="search"
              maxLength={100}
              defaultValue={search}
              placeholder={prompt}
            />
          </label>
          <select name="status" aria-label="Filter status" defaultValue={status}>
            <option value="">All statuses</option>
            <option value="active">Active</option>
            <option value="inactive">Inactive</option>
          </select>
          <select name="sort" aria-label="Sort entries" defaultValue={sort}>
            {Object.entries(orders).map(([v, title]) => (
              <option key={v} value={v}>
                {title}
              </option>
            ))}
          </select>
          <button className="btn primary">Apply</button>
        </form>
        <div className="catalog-head match-count">
          <span>
            {total} {total === 1 ? "result" : "results"}
          </span>
          {(search || status || sort !== "new") && (
            <Link href={path} className="catalog-link">
              Clear filters
            </Link>
          )}
        </div>
        {items.length ? (
          <CatalogActions kind={kind} items={items} />
        ) : (
          <div className="empty">
            <Icon size={38} />
            <h3>
              {all ? "No matching entries" : "No " + catalogs[kind].title.toLowerCase() + " yet"}
            </h3>
            <p>{all ? "Try another search or clear the filters." : catalogs[kind].hint}</p>
          </div>
        )}
        {pages > 1 && (
          <div className="pagination">
            {page > 1 && (
              <Link className="btn outline-btn" href={href(page - 1)}>
                Previous
              </Link>
            )}
            <span>
              Page {page} of {pages}
            </span>
            {page < pages && (
              <Link className="btn outline-btn" href={href(page + 1)}>
                Next
              </Link>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
