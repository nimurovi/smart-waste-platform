import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import {
  ArrowLeft,
  ArrowUpRight,
  CircleCheckBig,
  Clock3,
  ReceiptText,
  TriangleAlert,
} from "lucide-react";
import { AccessError, privateEnvelope } from "@/lib/access";
import { price } from "../catalog/types";
import { PendingActions } from "./checkout";

type Entry = {
  attemptId: string;
  transactionId?: string;
  requestNumber: string;
  requestId: string;
  status: "PAID" | "PENDING" | "FAILED" | "UNPAID";
  method?: string;
  reason?: string;
  amountMinor: number;
  createdAt: string;
  closedAt?: string;
  paidAt?: string;
};
export type PaymentPage = "history" | Promise<{ id: string }>;
const format = new Intl.DateTimeFormat("en-GB", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "Asia/Dhaka",
});
const date = (x: string) => format.format(new Date(x));
const captions = { PAID: "Paid", PENDING: "Pending", FAILED: "Failed", UNPAID: "Cancelled" };
const path = "/dashboard/payments";
async function fetchData<T>(url: string, token: string) {
  try {
    return await privateEnvelope<T>("/payments" + url, token);
  } catch (e) {
    if (e instanceof AccessError) {
      if (e.status === 401) redirect("/login");
      if (e.status === 403) redirect("/access-denied");
      if (e.status === 404) notFound();
    }
    throw e;
  }
}
function Badge({ entry }: { entry: Entry }) {
  return (
    <span className="pay-badge" data-state={entry.status}>
      {captions[entry.status]}
    </span>
  );
}
function Result({ entry: e }: { entry: Entry }) {
  const paid = e.status === "PAID",
    pending = e.status === "PENDING",
    cancelled = e.status === "UNPAID";
  const Icon = paid ? CircleCheckBig : pending ? Clock3 : TriangleAlert;
  const title = paid
    ? "Payment verified"
    : pending
      ? "Payment pending"
      : cancelled
        ? "Checkout cancelled"
        : e.reason === "expired"
          ? "Checkout expired"
          : "Checkout failed";
  return (
    <div className="pay-detail">
      <Link className="catalog-link" prefetch={false} href={path}>
        <ArrowLeft size={16} /> Payments
      </Link>
      <section className="panel pay-receipt">
        <div className="pay-summary" data-state={e.status}>
          <Icon size={28} />
          <div>
            <h2>{title}</h2>
            <p>SSLCommerz sandbox · {e.requestNumber}</p>
          </div>
          <strong>{price(e.amountMinor)}</strong>
        </div>
        <p>
          {paid
            ? "Your test payment was verified. No real funds were transferred."
            : pending
              ? "Check the payment status before taking any further action."
              : cancelled
                ? "Your pickup is still active. You can try again from the pickup details."
                : e.reason === "initialization"
                  ? "Checkout could not open. Return to your pickup to try again."
                  : "This payment did not complete. Return to your pickup to try again."}
        </p>
        <dl className="pay-data">
          <div>
            <dt>Payment status</dt>
            <dd>
              <Badge entry={e} />
            </dd>
          </div>
          <div>
            <dt>Checkout reference</dt>
            <dd>{e.attemptId}</dd>
          </div>
          <div>
            <dt>Transaction ID</dt>
            <dd>{e.transactionId ?? "Not issued"}</dd>
          </div>
          <div>
            <dt>Payment method</dt>
            <dd>{e.method ?? "Not recorded"}</dd>
          </div>
          <div>
            <dt>Started</dt>
            <dd>{date(e.createdAt)} (Dhaka)</dd>
          </div>
          {e.closedAt && (
            <div>
              <dt>{paid ? "Verified" : "Closed"}</dt>
              <dd>{date(e.paidAt ?? e.closedAt)} (Dhaka)</dd>
            </div>
          )}
        </dl>
        {pending && <PendingActions id={e.attemptId} amount={e.amountMinor} />}
        <Link prefetch={false} className="catalog-link" href={"/dashboard/requests/" + e.requestId}>
          View pickup <ArrowUpRight size={16} />
        </Link>
      </section>
    </div>
  );
}
export async function Payments({
  token,
  page,
  query,
}: {
  token: string;
  page: PaymentPage;
  query: string | string[] | undefined;
}) {
  if (page !== "history") {
    const { id } = await page;
    if (!/^SW[0-9a-f]{26}$/.test(id)) notFound();
    const { data } = await fetchData<Entry>("/" + id, token);
    return <Result entry={data} />;
  }
  const n = typeof query === "string" && /^[1-9]\d{0,5}$/.test(query) ? Number(query) : 1;
  const { data, meta } = await fetchData<Entry[]>("?page=" + n, token);
  return (
    <section className="panel pay-list">
      <div className="review-top">
        <h2>Payment history</h2>
        <small>SSLCommerz sandbox · Dhaka time</small>
      </div>
      {!data.length ? (
        <div className="empty">
          <ReceiptText size={36} />
          <h3>{n > 1 ? "No payments on this page" : "No payments yet"}</h3>
          <p>Checkout attempts and verified receipts will appear here.</p>
          <Link className="catalog-link" href={n > 1 ? path : "/dashboard/requests"}>
            {n > 1 ? "Back to payments" : "My requests"}
          </Link>
        </div>
      ) : (
        data.map((e) => (
          <article key={e.attemptId} className="pay-entry">
            <div>
              <strong>{e.requestNumber}</strong>
              <small>{date(e.paidAt ?? e.closedAt ?? e.createdAt)}</small>
            </div>
            <div>
              <small>{e.transactionId ? "Transaction ID" : "Checkout reference"}</small>
              <span>{e.transactionId ?? e.attemptId}</span>
            </div>
            <div>
              <strong>{price(e.amountMinor)}</strong>
              <small>{e.method ?? "Method unavailable"}</small>
            </div>
            <Badge entry={e} />
            <Link className="catalog-link" href={path + "/" + e.attemptId} prefetch={false}>
              View details <ArrowUpRight size={16} />
            </Link>
          </article>
        ))
      )}
      {meta && meta.totalPages > 1 && data.length > 0 && (
        <div className="pagination">
          {n > 1 && (
            <Link className="btn outline-btn" href={path + "?page=" + (n - 1)}>
              Previous
            </Link>
          )}
          Page {n} of {meta.totalPages}
          {n < meta.totalPages && (
            <Link className="btn outline-btn" href={path + "?page=" + (n + 1)}>
              Next
            </Link>
          )}
        </div>
      )}
    </section>
  );
}
