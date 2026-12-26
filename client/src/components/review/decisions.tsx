"use client";

import { useState, useRef, type FormEvent } from "react";
import { AccessError, accessToken, privateApi } from "@/lib/access";
import { accessMessage } from "../request-list";
import Link from "next/link";

export type Assignee = { id: string; name: string; email: string };
type Action = "approve" | "reassign" | "reject" | "cancel";
const labels = {
  approve: "Approve & assign",
  reassign: "Reassign",
  reject: "Reject pickup",
  cancel: "Cancel pickup",
};

export function Decisions({
  id,
  number,
  version,
  current,
  operators,
  scheduled,
}: {
  id: string;
  number: string;
  version: number;
  current?: string;
  operators: Assignee[];
  scheduled: boolean;
}) {
  const [action, setAction] = useState<Action>("approve");
  const [operatorId, setOperatorId] = useState("");
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [invalidReason, setInvalidReason] = useState(false);
  const [error, setError] = useState("");
  const dialog = useRef<HTMLDialogElement>(null);
  const selected = operators.find((o) => o.id === operatorId);
  function confirm(action: Action) {
    setError("");
    setInvalidReason(false);
    setReason("");
    setAction(action);
    dialog.current?.showModal();
  }
  async function submit(e: FormEvent) {
    e.preventDefault();
    if (busy) return;
    if (action === "reject" && !reason.trim()) return setInvalidReason(true);
    const payload = {
      action,
      version,
      ...(action === "reject"
        ? { reason: reason.trim() }
        : action === "cancel"
          ? {}
          : { operatorId }),
    };
    setError("");
    setBusy(true);
    try {
      await privateApi("/admin/requests/" + id + "/decision", await accessToken(), payload);
      window.location.reload();
    } catch (error) {
      setBusy(false);
      if (error instanceof AccessError && error.status === 409)
        setError(
          "This pickup has changed or collection has started. Refresh to see the latest details.",
        );
      else if (error instanceof AccessError && error.status === 422)
        setError("That Operator is unavailable. Refresh and choose another active Operator.");
      else if (error instanceof AccessError && [401, 403].includes(error.status))
        setError(accessMessage(error));
      else
        setError("We couldn’t confirm the change. Refresh and check the request before retrying.");
    }
  }
  return (
    <section className="panel review-decisions">
      <h2>{current ? "Manage assignment" : "Review decision"}</h2>
      <p>
        {scheduled
          ? "Reassigning keeps the confirmed date and time."
          : "Only active Operators can be assigned."}
      </p>
      {!!operators.length ? (
        <form
          className="filters"
          onSubmit={(e) => {
            e.preventDefault();
            confirm(current ? "reassign" : "approve");
          }}
        >
          <select
            required
            aria-label="Active Operator"
            value={operatorId}
            onChange={(e) => setOperatorId(e.target.value)}
          >
            <option value="">
              {current ? "Choose a different Operator" : "Choose an Operator"}
            </option>
            {operators.map((o) => (
              <option key={o.id} value={o.id}>
                {o.name} · {o.email}
              </option>
            ))}
          </select>
          <button className="btn primary">{current ? labels.reassign : labels.approve}</button>
        </form>
      ) : (
        <p className="notice">
          No {current ? "other " : ""}active Operator is available.{" "}
          <Link className="catalog-link" href="/admin/operators">
            Manage Operators
          </Link>
        </p>
      )}
      <div className="home-actions">
        <button className="btn outline-btn" onClick={() => confirm("reject")}>
          Reject pickup
        </button>
        <button className="btn outline-btn" onClick={() => confirm("cancel")}>
          Cancel pickup
        </button>
      </div>
      <dialog
        ref={dialog}
        className="panel review-dialog"
        aria-labelledby="confirm-title"
        onCancel={(e) => {
          if (busy) e.preventDefault();
        }}
      >
        <form onSubmit={submit}>
          <h2 id="confirm-title">{labels[action]}?</h2>
          <strong>{number}</strong>
          {action === "reject" ? (
            <label>
              Reason for rejection
              <textarea
                required
                maxLength={600}
                rows={4}
                placeholder="Explain why the pickup cannot proceed"
                value={reason}
                onChange={(e) => {
                  setInvalidReason(false);
                  setReason(e.target.value);
                }}
              />
              <small>The Customer will see this reason.</small>
            </label>
          ) : action === "cancel" ? (
            <p>The pickup will close. Its details and history will be kept.</p>
          ) : (
            <p>
              Assign this pickup to{" "}
              <strong>
                {selected?.name} ({selected?.email})
              </strong>
              ? {action === "reassign" ? "The previous Operator will lose access." : ""}
            </p>
          )}
          {invalidReason && (
            <p className="notice bad" role="alert">
              Enter the reason for the Customer.
            </p>
          )}
          {error && (
            <p className="notice bad" role="alert">
              {error}{" "}
              <button type="button" onClick={() => window.location.reload()}>
                Refresh
              </button>
            </p>
          )}
          <div className="home-actions">
            <button
              type="button"
              disabled={busy}
              className="btn outline-btn"
              onClick={() => dialog.current?.close()}
            >
              Go back
            </button>
            <button
              className={
                "btn primary" + (["reject", "cancel"].includes(action) ? " destructive" : "")
              }
              disabled={busy}
            >
              {busy ? "Saving…" : "Confirm " + labels[action].toLowerCase()}
            </button>
          </div>
        </form>
      </dialog>
    </section>
  );
}
