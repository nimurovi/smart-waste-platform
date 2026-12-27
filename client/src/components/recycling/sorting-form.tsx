"use client";

import { useRef, useState, type FormEvent } from "react";
import { Recycle, CheckCircle2 } from "lucide-react";
import { privateApi, accessToken, AccessError } from "@/lib/access";
import { accessMessage } from "../request-list";
import type { Details } from "../pickup/pages";

export type Center = { id: string; name: string; cityOrDistrict?: string };
type Props = {
  id: string;
  number: string;
  version: number;
  items: NonNullable<Details["items"]>;
  centers: Center[];
};
function parseWeight(text: string) {
  if (!/^\d{1,5}(?:\.\d{1,3})?$/.test(text.trim())) return null;
  const [kg, part = ""] = text.trim().split(".");
  return Number(kg) * 1000 + Number(part.padEnd(3, "0"));
}
function failure(e: unknown) {
  const code = e instanceof AccessError ? e.status : 0;
  if ([401, 403, 404].includes(code)) return accessMessage(e);
  if (code === 409) return "The pickup or payment has changed. Refresh before continuing.";
  if (code === 422)
    return "Check both weights. If the center is unavailable, refresh or leave it blank.";
  if (code === 400) return "Check your weights and processing notes.";
  return "We couldn’t confirm the update. Refresh the pickup before trying again.";
}
export function SortingForm({ id, number, version, items, centers }: Props) {
  const item = items.find((i) => i.processingStatus === "PENDING");
  const done = items.filter((i) => i.processingStatus === "PROCESSED").length;
  const ready = items.length > 0 && done === items.length;
  const actual = item?.actualGrams;
  const [yes, setYes] = useState(actual === 0 ? "0" : "");
  const [no, setNo] = useState(actual === 0 ? "0" : "");
  const [center, setCenter] = useState("");
  const [notes, setNotes] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const dialog = useRef<HTMLDialogElement>(null);
  const first = parseWeight(yes),
    second = parseWeight(no);
  const remaining =
    actual != null && first != null && second != null ? actual - first - second : null;
  if (!ready && (!item?.categoryId || actual == null))
    return (
      <p className="notice bad" role="alert">
        Collection data is incomplete. Contact an Admin.
      </p>
    );
  const selected = centers.find((c) => c.id === center);
  function review(e: FormEvent) {
    e.preventDefault();
    setError("");
    if (!ready && remaining !== 0) {
      setError(
        remaining == null
          ? "Enter both weights in kg using up to three decimal places."
          : "The two weights must equal the collected weight.",
      );
      return;
    }
    dialog.current?.showModal();
  }
  async function save() {
    if (busy || (!ready && remaining !== 0)) return;
    setBusy(true);
    try {
      const body = ready
        ? { action: "complete", version }
        : {
            action: "process",
            version,
            categoryId: item?.categoryId,
            recyclableKg: yes.trim(),
            nonRecyclableKg: no.trim(),
            ...(center ? { centerId: center } : {}),
            notes: notes.trim(),
          };
      await privateApi("/operator/recycling/" + id, await accessToken(), body);
      window.location.reload();
    } catch (e) {
      dialog.current?.close();
      setBusy(false);
      setError(failure(e));
    }
  }
  return (
    <section className="panel pickup collection-form sorting">
      <form onSubmit={review} className="pickup-stack">
        <div className="review-top">
          <h2>
            <Recycle size={22} />
            {ready ? "Ready to complete" : "Sort materials"}
          </h2>
          <span className="pickup-badge">
            {done} of {items.length} processed
          </span>
        </div>
        <div className="sorting-progress">
          <progress aria-label="Materials processed" max={items.length} value={done} />
        </div>
        {ready ? (
          <div>
            {items.map((i) => (
              <div className="pickup-line" key={i.categoryId}>
                <strong>{i.categoryName}</strong>
                <p>
                  {(i.processing?.recyclableGrams ?? 0) / 1000} kg recyclable ·{" "}
                  {(i.processing?.nonRecyclableGrams ?? 0) / 1000} kg non-recyclable
                </p>
              </div>
            ))}
            <p>All materials have been sorted. Review the results before notifying the Customer.</p>
          </div>
        ) : (
          item &&
          actual != null && (
            <>
              <div className="sorting-current">
                <div className="review-top">
                  <h3>{item.categoryName}</h3>
                  <strong>{actual / 1000} kg collected</strong>
                </div>
                <div className="pickup-fields">
                  <label>
                    Recyclable (kg)
                    <input
                      inputMode="decimal"
                      maxLength={9}
                      required
                      value={yes}
                      placeholder="0.000"
                      onChange={(e) => {
                        setYes(e.target.value);
                        setError("");
                      }}
                    />
                  </label>
                  <label>
                    Non-recyclable (kg)
                    <input
                      inputMode="decimal"
                      maxLength={9}
                      required
                      value={no}
                      placeholder="0.000"
                      onChange={(e) => {
                        setNo(e.target.value);
                        setError("");
                      }}
                    />
                  </label>
                </div>
                <div
                  className="sorting-balance"
                  role="status"
                  data-state={remaining === null ? "empty" : remaining === 0 ? "ok" : "adjust"}
                >
                  {remaining === 0 ? (
                    <>
                      <CheckCircle2 size={17} /> Weights match · {actual / 1000} kg
                    </>
                  ) : remaining === null ? (
                    "Enter both weights to the nearest gram. Use 0 if none."
                  ) : (
                    Math.abs(remaining) / 1000 +
                    " kg " +
                    (remaining > 0 ? "left to record" : "over the collected weight")
                  )}
                </div>
              </div>
              <label>
                Recycling center (optional)
                <select
                  value={center}
                  onChange={(e) => {
                    setCenter(e.target.value);
                    setError("");
                  }}
                >
                  <option value="">No center selected</option>
                  {centers.map((c) => (
                    <option key={c.id} value={c.id}>
                      {[c.name, c.cityOrDistrict].filter(Boolean).join(" · ")}
                    </option>
                  ))}
                </select>
                {!centers.length && (
                  <small>No active centers. You can still save the weights.</small>
                )}
              </label>
              <label>
                Processing notes (optional)
                <textarea
                  value={notes}
                  maxLength={600}
                  rows={2}
                  placeholder="Add sorting details for staff"
                  onChange={(e) => setNotes(e.target.value)}
                />
                <small>Visible to the assigned Operator and Admins only.</small>
              </label>
            </>
          )
        )}
        {error && (
          <div className="notice bad" role="alert">
            {error}
          </div>
        )}
        <button className="btn primary" disabled={busy} type="submit">
          {ready ? "Complete pickup" : "Review material"}
        </button>
      </form>
      <dialog
        className="panel review-dialog"
        ref={dialog}
        aria-labelledby="sorting-title"
        onCancel={(e) => {
          if (busy) e.preventDefault();
        }}
      >
        <h2 id="sorting-title">
          {ready ? "Complete this pickup?" : "Save sorting for " + item?.categoryName + "?"}
        </h2>
        <p>{number}</p>
        {ready ? (
          <p>We’ll mark the pickup completed and notify the Customer. Payment will remain paid.</p>
        ) : (
          <>
            <div className="pickup-line">
              <strong>Recyclable</strong>
              <span>{yes} kg</span>
            </div>
            <div className="pickup-line">
              <strong>Non-recyclable</strong>
              <span>{no} kg</span>
            </div>
            <p>{selected?.name ?? "No center selected"}</p>
            {notes.trim() && <p>Staff notes · {notes.trim()}</p>}
            <p>These weights will be locked once saved. The Customer will see the results.</p>
          </>
        )}
        <div className="home-actions">
          <button
            className="btn outline-btn"
            disabled={busy}
            onClick={() => dialog.current?.close()}
          >
            Go back
          </button>
          <button className="btn primary" disabled={busy} onClick={save}>
            {busy ? "Saving…" : ready ? "Confirm and notify" : "Save material"}
          </button>
        </div>
      </dialog>
    </section>
  );
}
