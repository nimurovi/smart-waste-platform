"use client";

import { useRef, useState, useEffect } from "react";
import { Bell, X } from "lucide-react";
import { accessToken, privateApi, privateEnvelope, type Role } from "@/lib/access";
import { accessMessage } from "../request-list";

type Notice = {
  _id: string;
  requestId: string;
  requestNumber: string;
  message: string;
  createdAt: string;
  readAt?: string;
};
type Feed = { items: Notice[]; unread: number };
const date = new Intl.DateTimeFormat("en-GB", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "Asia/Dhaka",
});
export function Inbox({ role }: { role: Role }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [items, setItems] = useState<Notice[]>([]);
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(1);
  const [unread, setUnread] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const generation = useRef(0);
  useEffect(() => {
    const request = ++generation.current;
    let disposed = false;
    async function count() {
      try {
        const data = await privateApi<Feed>("/notifications?limit=1", await accessToken());
        if (!disposed && request === generation.current) setUnread(data.unread);
      } catch {
        /* The inbox retries with a visible message when opened. */
      }
    }
    void count();
    return () => {
      disposed = true;
    };
  }, []);
  async function load(next: number, readId?: string) {
    const request = ++generation.current;
    setBusy(true);
    setError("");
    try {
      const token = await accessToken();
      if (readId) await privateApi("/notifications/" + readId + "/read", token, {});
      const result = await privateEnvelope<Feed>("/notifications?limit=6&page=" + next, token);
      if (request !== generation.current) return;
      setItems(result.data.items);
      setUnread(result.data.unread);
      setPage(next);
      setPages(result.meta?.totalPages || 1);
    } catch (e) {
      if (request === generation.current) setError(accessMessage(e));
    } finally {
      if (request === generation.current) setBusy(false);
    }
  }
  return (
    <>
      <button
        type="button"
        className="inbox-button"
        aria-label={"Notifications, " + unread + " unread"}
        onClick={() => {
          dialog.current?.showModal();
          void load(1);
        }}
      >
        <Bell size={21} />
        {unread > 0 && <span>{unread > 99 ? "99+" : unread}</span>}
      </button>
      <dialog ref={dialog} aria-labelledby="inbox-title" className="panel review-dialog inbox">
        <div className="review-top">
          <h2 id="inbox-title">Notifications</h2>
          <button
            type="button"
            aria-label="Close notifications"
            onClick={() => dialog.current?.close()}
          >
            <X size={21} />
          </button>
        </div>
        {busy && <p role="status">Updating…</p>}
        {error ? (
          <p className="notice bad" role="alert">
            {error} <button onClick={() => load(page)}>Retry</button>
          </p>
        ) : !busy && !items.length ? (
          <p>No notifications yet.</p>
        ) : (
          <ul>
            {items.map((n) => (
              <li key={n._id} data-unread={!n.readAt}>
                <strong>{n.requestNumber}</strong>
                <p>{n.message}</p>
                <time dateTime={n.createdAt}>{date.format(new Date(n.createdAt))} · Dhaka</time>
                <div className="review-top">
                  {role === "OPERATOR" ? (
                    <a
                      className="catalog-link"
                      href={"/operator/requests?search=" + encodeURIComponent(n.requestNumber)}
                    >
                      Check assignment
                    </a>
                  ) : (
                    <a
                      className="catalog-link"
                      href={
                        (role === "ADMIN" ? "/admin/requests?review=" : "/dashboard/requests/") +
                        n.requestId
                      }
                    >
                      View pickup
                    </a>
                  )}
                  {!n.readAt && (
                    <button
                      disabled={busy}
                      className="catalog-link"
                      onClick={() => load(page, n._id)}
                    >
                      Mark as read
                    </button>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
        {pages > 1 && (
          <div className="pagination">
            <button disabled={busy || page === 1} onClick={() => load(page - 1)}>
              Previous
            </button>
            {page} / {pages}
            <button disabled={busy || page === pages} onClick={() => load(page + 1)}>
              Next
            </button>
          </div>
        )}
      </dialog>
    </>
  );
}
