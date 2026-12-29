"use client";

import { Activity } from "./feedback/activity";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { ChevronDown, ClipboardList, Search } from "lucide-react";
import { accessToken, AccessError, privateApi, privateEnvelope, type Pickup } from "@/lib/access";

const limit = 5;
const statusName = (status: string) => status.replaceAll("_", " ").toLowerCase();

export function accessMessage(error: unknown) {
  if (error instanceof AccessError) {
    if (error.status === 401) {
      window.location.replace("/unauthorized");
      return "Please log in again.";
    }
    if (error.status === 403) {
      window.location.replace("/access-denied");
      return "Access denied.";
    }
    if (error.status === 404) return "This request is no longer available. Refresh the list.";
  }
  return "Unable to load data right now. Please try again.";
}

export function RequestList({
  initial,
  counts,
  total,
  customer,
  operator,
}: {
  operator?: boolean;
  customer?: boolean;
  initial: Pickup[];
  counts: Record<string, number>;
  total: number;
}) {
  const [rows, setRows] = useState(initial);
  const [selected, setSelected] = useState<Pickup | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [query, setQuery] = useState({ search: "", status: "", page: 1, sortOrder: "desc" });
  const [pageCount, setPageCount] = useState(Math.ceil(total / limit));

  async function load(next: typeof query) {
    setBusy(true);
    setSelected(null);
    setError("");
    try {
      const params = new URLSearchParams({
        page: String(next.page),
        limit: String(limit),
        sortOrder: next.sortOrder,
      });
      if (next.search) params.set("search", next.search);
      if (next.status) params.set("status", next.status);
      const results = await privateEnvelope<Pickup[]>("/requests?" + params, await accessToken());
      setRows(results.data);
      setQuery(next);
      setPageCount(results.meta?.totalPages ?? 1);
    } catch (e) {
      setError(accessMessage(e));
    } finally {
      setBusy(false);
    }
  }

  function filter(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const form = new FormData(event.currentTarget);
    void load({
      page: 1,
      search: String(form.get("search")).trim(),
      status: String(form.get("status")),
      sortOrder: String(form.get("sortOrder")),
    });
  }

  async function toggle(id: string) {
    setError("");
    if (selected?._id === id) {
      setSelected(null);
      return;
    }
    setBusy(true);
    setSelected(null);
    try {
      setSelected(
        await privateApi<Pickup>("/requests/" + encodeURIComponent(id), await accessToken()),
      );
    } catch (e) {
      setError(accessMessage(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="panel" id="requests" aria-busy={busy}>
      <h2>Collection requests</h2>
      {total > 0 && (
        <form onSubmit={filter} className="filters">
          <label className="field">
            <Search />
            <input
              name="search"
              type="search"
              aria-label="Search by request number"
              maxLength={100}
              placeholder="Request number"
            />
          </label>
          <select aria-label="Request status" name="status" defaultValue="">
            <option value="">All statuses</option>
            {Object.keys(counts).map((status) => (
              <option key={status} value={status}>
                {statusName(status)}
              </option>
            ))}
          </select>
          <select aria-label="Sort order" name="sortOrder" defaultValue="desc">
            <option value="desc">Newest first</option>
            <option value="asc">Oldest first</option>
          </select>
          <button disabled={busy} className="btn primary">
            Apply
          </button>
        </form>
      )}
      {error && (
        <p className="notice bad" role="alert">
          {error}
        </p>
      )}
      {busy && <Activity label="Loading requests…" />}
      {rows.length === 0 && !busy && (
        <div className="empty">
          <ClipboardList size={35} strokeWidth={1.5} />
          <h3>{total ? "No matching requests" : "No collections yet"}</h3>
          <p>
            {total ? "Try another request number or status." : "New requests will appear here."}
          </p>
        </div>
      )}
      {rows.map((row) => (
        <div className="record" key={row._id}>
          {customer || operator ? (
            <Link
              className="record-button pickup-row"
              href={(operator ? "/operator/requests/" : "/dashboard/requests/") + row._id}
            >
              <strong>{row.requestNumber}</strong>
              <span>{row.pickup?.areaName}</span>
              <time dateTime={row.createdAt}>
                {new Date(row.createdAt).toLocaleDateString("en-GB", { timeZone: "Asia/Dhaka" })}
              </time>
              <span className="pickup-badge">{statusName(row.requestStatus)}</span>
              <span className="catalog-link">{operator ? "Manage" : "View details"}</span>
            </Link>
          ) : (
            <button
              className="record-button"
              disabled={busy}
              onClick={() => toggle(row._id)}
              aria-expanded={selected?._id === row._id}
            >
              <strong>{row.requestNumber}</strong>
              <span>{row.pickup?.areaName}</span>
              <span>
                {new Date(row.createdAt).toLocaleDateString("en-GB", { timeZone: "UTC" })}
              </span>
              <span className="badge">{statusName(row.requestStatus)}</span>
              <ChevronDown size={17} />
            </button>
          )}
          {selected?._id === row._id && (
            <div className="details">
              {selected.customerSnapshot && (
                <p>
                  {selected.customerSnapshot.name} · {selected.customerSnapshot.phone}
                </p>
              )}
              <p>{selected.pickup?.address}</p>
              {selected.pickup?.preferredDate && (
                <p>Preferred date — {selected.pickup.preferredDate}</p>
              )}
              {selected.paymentStatus && <p>Payment — {statusName(selected.paymentStatus)}</p>}
              {selected.items?.map((item, i) => (
                <p key={i}>
                  {item.categoryName}
                  {typeof item.estimatedGrams === "number" &&
                    " · Estimated " + item.estimatedGrams / 1000 + " kg"}
                  {typeof item.actualGrams === "number" &&
                    " · Collected " + item.actualGrams / 1000 + " kg"}
                </p>
              ))}
            </div>
          )}
        </div>
      ))}
      {(pageCount > 1 || query.page > 1) && (
        <div className="pagination">
          <button
            className="btn outline-btn"
            disabled={busy || query.page === 1}
            onClick={() => load({ ...query, page: query.page - 1 })}
          >
            Previous
          </button>
          <span>Page {query.page}</span>
          <button
            className="btn outline-btn"
            disabled={busy || rows.length < limit || query.page >= pageCount}
            onClick={() => load({ ...query, page: query.page + 1 })}
          >
            Next
          </button>
        </div>
      )}
    </section>
  );
}
