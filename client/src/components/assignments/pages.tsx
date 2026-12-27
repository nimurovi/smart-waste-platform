import { RecyclingQueue } from "../recycling/queue";
import { SortingForm, type Center } from "../recycling/sorting-form";
import { CollectionForm, type CollectionOptions } from "./collection-form";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import {
  ArrowLeft,
  ArrowUpRight,
  CalendarDays,
  ClipboardList,
  MapPin,
  Phone,
  Search,
} from "lucide-react";
import { AccessError, privateApi, privateEnvelope } from "@/lib/access";
import { RequestDetails, type Details } from "../pickup/pages";
import { ScheduleForm, type ScheduleOptions } from "./schedule-form";

export type AssignmentPage = "list" | "recycling" | Promise<{ id: string }>;
type Query = Record<string, string | string[] | undefined>;
type Assigned = Details & {
  customerSnapshot?: { name: string; phone?: string };
  recyclingVersion?: number;
  collectionOptions?: CollectionOptions;
  scheduleOptions?: ScheduleOptions;
  createdAt: string;
};
const path = "/operator/requests";
const states = [
  "APPROVED",
  "SCHEDULED",
  "COLLECTED",
  "AWAITING_PAYMENT",
  "PAID",
  "COMPLETED",
  "CANCELLED",
  "REJECTED",
];
const label = (key: string) => key.charAt(0) + key.slice(1).toLowerCase().replaceAll("_", " ");
const stamp = new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Dhaka", dateStyle: "medium" });
function handle(e: unknown): never {
  if (e instanceof AccessError) {
    if (e.status === 401) redirect("/login");
    if (e.status === 403) redirect("/access-denied");
    if (e.status === 404) notFound();
  }
  throw e;
}
function filters(params: Query) {
  const read = (key: string) => (typeof params[key] === "string" ? params[key].trim() : "");
  const query = new URLSearchParams();
  const search = read("search").slice(0, 100);
  if (search) query.set("search", search);
  if (states.includes(read("status"))) query.set("status", read("status"));
  if (read("sortOrder") === "asc") query.set("sortOrder", "asc");
  if (/^[1-9]\d{0,4}$/.test(read("page"))) query.set("page", read("page"));
  return query;
}
function directoryUrl(query: URLSearchParams, index?: number) {
  const params = new URLSearchParams(query);
  if (index) params.set("page", String(index));
  return path + (params.size ? "?" + params : "");
}
export async function Assignments({
  token,
  page,
  params,
}: {
  token: string;
  page: AssignmentPage;
  params: Query;
}) {
  const query = filters(params);
  if (page === "recycling") return <RecyclingQueue token={token} query={query} />;
  if (page === "list") return <Directory token={token} query={query} />;
  const { id } = await page;
  if (!/^[a-f0-9]{24}$/i.test(id)) notFound();
  const data = await privateApi<Assigned>(path + "/" + id, token).catch(handle);
  const centers =
    data.recyclingVersion !== undefined &&
    data.items?.some((item) => item.processingStatus === "PENDING")
      ? await privateApi<Center[]>("/catalog/centers", token).catch(handle)
      : [];
  const fromQueue = params.from === "recycling";
  const contact = data.customerSnapshot;
  const pickup = data.pickup;
  return (
    <div className="review-page assignment-detail">
      <Link
        className="catalog-link"
        href={fromQueue ? "/operator/recycling?" + query : directoryUrl(query)}
      >
        <ArrowLeft size={16} />
        {fromQueue ? "Recycling" : "Assigned requests"}
      </Link>
      <section className="panel assignment-contact">
        <div>
          <span className="kicker">Customer</span>
          <h2>{contact?.name}</h2>
          <p>
            {[pickup?.address, pickup?.areaName, pickup?.cityOrDistrict].filter(Boolean).join(", ")}
          </p>
          {pickup?.instructions && (
            <p>
              <strong>Instructions</strong> · {pickup.instructions}
            </p>
          )}
        </div>
        {contact?.phone && (
          <a className="btn outline-btn" href={"tel:" + contact.phone}>
            <Phone size={17} />
            {contact.phone}
          </a>
        )}
      </section>
      {data.scheduleOptions ? (
        <ScheduleForm
          key={id + "-" + data.scheduleOptions.version}
          id={id}
          number={data.requestNumber}
          options={data.scheduleOptions}
          preference={pickup}
        />
      ) : (
        data.requestStatus === "SCHEDULED" && (
          <div className="assignment-confirmed" role="status">
            <CalendarDays size={24} />
            <div>
              <h2>{data.collectionStartedAt ? "Collection in progress" : "Pickup scheduled"}</h2>
              <p>
                {pickup?.confirmedDate} · {pickup?.confirmedSlot} (Dhaka time)
              </p>
            </div>
          </div>
        )
      )}
      {data.collectionOptions && (
        <CollectionForm
          key={id + "-" + data.collectionOptions.version}
          data={data}
          options={data.collectionOptions}
        />
      )}
      {data.recyclingVersion !== undefined && (
        <SortingForm
          key={id + "-" + data.recyclingVersion}
          id={id}
          number={data.requestNumber}
          version={data.recyclingVersion}
          items={data.items ?? []}
          centers={centers}
        />
      )}
      {data.requestStatus === "COMPLETED" && (
        <div className="assignment-confirmed" role="status">
          <div>
            <h2>Recycling completed</h2>
            <p>All materials have been processed. The Customer can view the summary.</p>
          </div>
          <Link href="/operator/recycling" className="btn outline-btn">
            Back to recycling
          </Link>
        </div>
      )}
      <RequestDetails data={data} operatorView />
    </div>
  );
}

async function Directory({ token, query }: { token: string; query: URLSearchParams }) {
  const { data, meta } = await privateEnvelope<Assigned[]>(path + "?limit=8&" + query, token).catch(
    handle,
  );
  const total = meta?.total ?? 0;
  const pages = Math.max(1, meta?.totalPages ?? 1);
  const page = Number(query.get("page") ?? "1");
  if (page > pages) redirect(directoryUrl(query, pages));
  const filtered = query.has("search") || query.has("status");
  return (
    <section className="panel assignments">
      <div className="review-top">
        <h2>
          {total} {total === 1 ? "pickup" : "pickups"}
        </h2>
        <Link
          className="catalog-link"
          href={query.get("status") === "APPROVED" ? path : path + "?status=APPROVED"}
        >
          {query.get("status") === "APPROVED" ? "All requests" : "Awaiting schedule"}
        </Link>
      </div>
      <form action={path} method="get" className="filters" key={query.toString()}>
        <label className="field">
          <Search />
          <input
            type="search"
            name="search"
            aria-label="Search assignments"
            placeholder="Number, name, area or material"
            maxLength={100}
            defaultValue={query.get("search") ?? ""}
          />
        </label>
        <select name="status" aria-label="Request status" defaultValue={query.get("status") ?? ""}>
          <option value="">All statuses</option>
          {states.map((s) => (
            <option key={s} value={s}>
              {label(s)}
            </option>
          ))}
        </select>
        <select
          name="sortOrder"
          aria-label="Request date"
          defaultValue={query.get("sortOrder") ?? "desc"}
        >
          <option value="desc">Newest first</option>
          <option value="asc">Oldest first</option>
        </select>
        <button className="btn primary">Apply</button>
        <Link className="catalog-link" href={path}>
          Reset
        </Link>
      </form>
      {data.length === 0 ? (
        <div className="empty">
          <ClipboardList size={38} />
          <h3>{filtered ? "No matching assignments" : "No assigned pickups yet"}</h3>
          <p>
            {filtered
              ? "Try a different search or reset the filters."
              : "Pickups will appear here when an Admin assigns them to you."}
          </p>
        </div>
      ) : (
        <div className="assignment-grid">
          {data.map((r) => (
            <Link
              prefetch={false}
              key={r._id}
              className="assignment-card"
              href={path + "/" + r._id + (query.size ? "?" + query : "")}
            >
              <div className="review-top">
                <strong>{r.requestNumber}</strong>
                <span className="pickup-badge" data-state={r.requestStatus}>
                  {label(r.requestStatus)}
                </span>
              </div>
              <div>
                <h3>{r.customerSnapshot?.name}</h3>
                <div className="assignment-place">
                  <MapPin size={16} />
                  <span>
                    {[r.pickup?.address, r.pickup?.areaName, r.pickup?.cityOrDistrict]
                      .filter(Boolean)
                      .join(", ")}
                  </span>
                </div>
              </div>
              <div className="assignment-tags">
                {r.items?.map((i, n) => (
                  <span key={n}>
                    {i.categoryName} ·{" "}
                    {i.estimatedGrams == null ? "—" : i.estimatedGrams / 1000 + " kg"}
                  </span>
                ))}
              </div>
              <div className="assignment-days">
                <p>
                  Preferred · {r.pickup?.preferredDate} {r.pickup?.preferredSlotLabel}
                </p>
                {r.pickup?.confirmedDate && (
                  <strong>
                    Confirmed · {r.pickup.confirmedDate} {r.pickup.confirmedSlot}
                  </strong>
                )}
              </div>
              <div className="review-top assignment-bottom">
                <small>Requested {stamp.format(new Date(r.createdAt))}</small>
                <span className="catalog-link">
                  Manage <ArrowUpRight size={16} />
                </span>
              </div>
            </Link>
          ))}
        </div>
      )}
      {pages > 1 && (
        <div className="pagination">
          {page > 1 && (
            <Link className="btn outline-btn" href={directoryUrl(query, page - 1)}>
              Previous
            </Link>
          )}
          Page {page} of {pages}
          {page < pages && (
            <Link className="btn outline-btn" href={directoryUrl(query, page + 1)}>
              Next
            </Link>
          )}
        </div>
      )}
    </section>
  );
}
