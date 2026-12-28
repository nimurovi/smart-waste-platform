import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowLeft, ArrowUpRight, ClipboardList, Search, UserRound } from "lucide-react";
import { AccessError, privateEnvelope, privateApi, type Pickup } from "@/lib/access";
import { RequestDetails, type Details } from "../pickup/pages";
import { Decisions, type Assignee } from "./decisions";

const path = "/admin/requests";
const states = [
  "REQUESTED",
  "APPROVED",
  "SCHEDULED",
  "REJECTED",
  "CANCELLED",
  "COLLECTED",
  "AWAITING_PAYMENT",
  "PAID",
  "COMPLETED",
];
const payments = ["UNPAID", "PENDING", "PAID", "FAILED"];
const label = (key: string) => key.slice(0, 1) + key.slice(1).toLowerCase().replaceAll("_", " ");
const date = new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Dhaka", dateStyle: "medium" });
type Review = Details & {
  customerSnapshot?: { name: string; phone: string; email: string };
  operatorId?: string;
  decisionVersion: number;
  canReview: boolean;
  createdAt: string;
};

function handle(error: unknown): never {
  if (error instanceof AccessError) {
    if (error.status === 401) redirect("/login");
    if (error.status === 403) redirect("/access-denied");
    if (error.status === 404) notFound();
  }
  throw error;
}

async function ReviewPage({ token, id, back }: { token: string; id: string; back: string }) {
  if (!/^[a-f0-9]{24}$/i.test(id)) notFound();
  const data = await privateApi<Review>(path + "/" + id, token).catch(handle);
  const operators = data.canReview
    ? await privateApi<Assignee[]>(path + "/operators", token).catch(handle)
    : [];
  const customer = data.customerSnapshot;
  return (
    <div className="review-page">
      <Link className="catalog-link" href={back}>
        <ArrowLeft size={16} /> All requests
      </Link>
      <section className="review-contact panel">
        <UserRound size={23} />
        <div>
          <h2>{customer?.name || "Customer"}</h2>
          <p>{[customer?.phone, customer?.email].filter(Boolean).join(" · ")}</p>
        </div>
        <span>Submitted {date.format(new Date(data.createdAt))}</span>
      </section>
      <RequestDetails data={data} admin />
      {data.canReview ? (
        <Decisions
          key={id + ":" + data.decisionVersion}
          id={id}
          number={data.requestNumber}
          version={data.decisionVersion}
          current={data.operatorId}
          operators={operators.filter((o) => o.id !== data.operatorId)}
          scheduled={data.requestStatus === "SCHEDULED"}
        />
      ) : (
        <p className="notice">Review is closed for this request. Its history remains available.</p>
      )}
    </div>
  );
}

export async function ReviewDirectory({
  token,
  params,
}: {
  token: string;
  params: Record<string, string | string[] | undefined>;
}) {
  const read = (key: string) => (typeof params[key] === "string" ? params[key].trim() : "");
  const feeReview = read("feeReview") === "1";
  const search = read("search").slice(0, 100);
  const status = states.includes(read("status")) ? read("status") : "";
  const payment = payments.includes(read("payment")) ? read("payment") : "";
  const sortOrder = read("sortOrder") === "asc" ? "asc" : "desc";
  const page = /^[1-9]\d{0,4}$/.test(read("page")) ? Number(read("page")) : 1;
  const query = new URLSearchParams({ page: String(page), sortOrder });
  if (feeReview) query.set("feeReview", "1");
  if (search) query.set("search", search);
  if (status) query.set("status", status);
  if (payment) query.set("payment", payment);
  function href(index: number, review?: string) {
    const q = new URLSearchParams(query);
    q.set("page", String(index));
    if (review) q.set("review", review);
    return path + "?" + q;
  }
  if (read("review")) return <ReviewPage token={token} id={read("review")} back={href(page)} />;
  const { data, meta } = await privateEnvelope<(Pickup & { feeReview?: boolean })[]>(
    path + "?" + query + "&limit=8",
    token,
  ).catch(handle);
  const pages = Math.max(1, meta?.totalPages ?? 1);
  if (page > pages) redirect(href(pages));
  return (
    <section className="panel review-directory">
      <div className="review-top">
        <h2>
          {feeReview && "Fee review · "}
          {meta?.total ?? 0} {meta?.total === 1 ? "request" : "requests"}
        </h2>
        <Link className="catalog-link" href={feeReview ? path : path + "?feeReview=1"}>
          {feeReview ? "Exit fee review" : "Review unsupported fees"}
        </Link>
        <Link
          className="catalog-link"
          href={status === "REQUESTED" ? path : path + "?status=REQUESTED"}
        >
          {status === "REQUESTED" ? "Show all" : "Pending review"}
        </Link>
      </div>
      <form className="filters" action={path} method="get" key={query.toString()}>
        {feeReview && <input type="hidden" name="feeReview" value="1" />}
        <label className="field">
          <Search />
          <input
            name="search"
            type="search"
            aria-label="Customer or request number"
            defaultValue={search}
            maxLength={100}
            placeholder="Name or request no."
          />
        </label>
        <select name="status" aria-label="Request status" defaultValue={status}>
          <option value="">All statuses</option>
          {states.map((s) => (
            <option key={s} value={s}>
              {label(s)}
            </option>
          ))}
        </select>
        <select name="payment" aria-label="Payment status" defaultValue={payment}>
          <option value="">All payments</option>
          {payments.map((s) => (
            <option key={s} value={s}>
              {label(s)}
            </option>
          ))}
        </select>
        <select name="sortOrder" aria-label="Sort order" defaultValue={sortOrder}>
          <option value="desc">Newest first</option>
          <option value="asc">Oldest first</option>
        </select>
        <button className="btn primary">Apply</button>
        <Link className="catalog-link" href={path}>
          Reset
        </Link>
      </form>
      {data.length ? (
        <>
          <div className="review-row review-label">
            <span>Request / Date</span>
            <span>Customer / Area</span>
            <span>Status</span>
            <span>Payment</span>
            <span />
          </div>
          {data.map((r) => (
            <Link key={r._id} className="review-row" href={href(page, r._id)}>
              <span>
                <strong>{r.requestNumber}</strong>
                <small>{date.format(new Date(r.createdAt))}</small>
                {r.feeReview && <strong>Fee review required</strong>}
              </span>
              <span>
                <strong>{r.customerSnapshot?.name ?? "Customer"}</strong>
                <small>{r.pickup?.areaName}</small>
              </span>
              <span className="pickup-badge" data-state={r.requestStatus}>
                {label(r.requestStatus)}
              </span>
              <span>{r.paymentStatus ? label(r.paymentStatus) : "—"}</span>
              <span className="catalog-link">
                View <ArrowUpRight size={16} />
              </span>
            </Link>
          ))}
        </>
      ) : (
        <div className="empty">
          <ClipboardList size={34} />
          <h3>No matching pickups</h3>
          <p>Try another search or reset the filters.</p>
        </div>
      )}
      {pages > 1 && (
        <div className="pagination">
          {page > 1 && (
            <Link className="btn outline-btn" href={href(page - 1)}>
              Previous
            </Link>
          )}{" "}
          Page {page} of {pages}{" "}
          {page < pages && (
            <Link className="btn outline-btn" href={href(page + 1)}>
              Next
            </Link>
          )}
        </div>
      )}
    </section>
  );
}
