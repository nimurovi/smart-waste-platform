"use client";

import { Activity } from "../feedback/activity";

import { useRouter } from "next/navigation";
import { feePreview, feeRange, feeWarning } from "@/lib/fee-policy";
import { useRef, useState, type FormEvent } from "react";
import { CheckCheck, Scale, Truck } from "lucide-react";
import { accessToken, AccessError, privateApi } from "@/lib/access";
import { price } from "../catalog/types";
import type { Details } from "../pickup/pages";
import { accessMessage } from "../request-list";

export type CollectionOptions = { action: "start" | "record" | "confirm"; version: number };
const stages = {
  start: {
    title: "Start collection",
    button: "Start collection",
    confirm: "Yes, start collection",
    icon: Truck,
    hint: "Weigh the waste before taking it. Enter each measurement in kg, or 0 for a missing material. Starting locks cancellation and assignment.",
    warning:
      "The Customer and Admin will no longer be able to cancel this pickup. The assigned Operator will also be locked.",
  },
  record: {
    title: "Record collected waste",
    button: "Review weights",
    confirm: "Save collection",
    icon: Scale,
    hint: "Enter the actual weight of each material in kg, with up to three decimal places. Use 0 for a missing material.",
    warning:
      "Check every weight. Once saved, these measurements are locked and the Customer will be notified.",
  },
  confirm: {
    title: "Review final fee",
    button: "Confirm fee",
    confirm: "Confirm and notify",
    icon: CheckCheck,
    hint: "Check the recorded weights and the original rates before confirming the fee.",
    warning:
      "We’ll send the Customer the confirmed fee and move this request to Awaiting payment. Payment stays unpaid.",
  },
};
function feedback(e: unknown, uploading: boolean) {
  const status = e instanceof AccessError ? e.status : 0;
  if ([401, 403, 404].includes(status)) return accessMessage(e);
  if (status === 409)
    return "This pickup has changed or a saved price is missing. Refresh the page and check the request.";
  if (status === 400 || status === 422)
    return "Check the measured weights and the allowed fee range. Do not change accurate weights to meet a limit.";
  if (status === 413 || status === 415) return "Use a valid JPEG, PNG or WebP image up to 5 MiB.";
  if (status === 502 && uploading) return "Proof upload failed. Try again or remove the image.";
  return "We couldn’t confirm the result. Refresh the pickup before trying again.";
}
export function CollectionForm({ data, options }: { data: Details; options: CollectionOptions }) {
  const router = useRouter();
  const [started, setStarted] = useState<number>();
  const current: CollectionOptions =
    options.action === "start" && started != null
      ? { action: "record", version: started }
      : options;
  const { action } = current;
  const stage = stages[action];
  const Icon = stage.icon;
  const items = data.items ?? [];
  const [weights, setWeights] = useState<string[]>(() => items.map(() => ""));
  const [notes, setNotes] = useState("");
  const [proof, setProof] = useState<File>();
  const input = useRef<HTMLInputElement>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const fee = data.finalFeeMinor;
  const total = feePreview(
    items.map((item, i) => ({ kg: weights[i], rate: item.savedUnitPriceMinor })),
  );
  function review(e: FormEvent) {
    e.preventDefault();
    setError("");
    if (action !== "confirm") {
      if (!weights.every((w) => /^\d{1,5}(?:\.\d{1,3})?$/.test(w.trim())))
        return setError("Enter 0 to 99999.999 kg for each material. Use a decimal point.");
      if (!weights.some((w) => Number(w) > 0))
        return setError("The total collected weight must be greater than zero.");
      if (total == null) return setError("Missing saved rate. Contact an Admin.");
      const warning = feeWarning(total, true);
      if (warning) return setError(warning);
      if (
        proof &&
        (!["image/jpeg", "image/png", "image/webp"].includes(proof.type) ||
          !proof.size ||
          proof.size > 5 * 1024 * 1024)
      )
        return setError("Choose a JPEG, PNG or WebP file up to 5 MiB, or remove the image.");
    }
    dialog.current?.showModal();
  }
  async function save() {
    if (busy) return;
    setBusy(true);
    try {
      let body: object = current;
      if (action !== "confirm") {
        body = {
          ...current,
          ...(action === "record" ? { notes: notes.trim() } : {}),
          items: items.map((item, i) => ({
            categoryId: item.categoryId,
            actualKg: weights[i].trim(),
          })),
        };
        if (proof) {
          const form = new FormData();
          form.set("payload", JSON.stringify(body));
          form.set("image", proof);
          body = form;
        }
      }
      const result = await privateApi<{ version: number }>(
        "/operator/requests/" + data._id + "/collection",
        await accessToken(),
        body,
      );
      if (action === "start") {
        dialog.current?.close();
        setStarted(result.version);
        setBusy(false);
        router.refresh();
      } else window.location.reload();
    } catch (e) {
      setBusy(false);
      dialog.current?.close();
      setError(feedback(e, Boolean(proof)));
    }
  }
  return (
    <section className="panel pickup collection-form">
      <h2>
        <Icon size={23} aria-hidden />
        {stage.title}
      </h2>
      <form className="pickup-stack" onSubmit={review}>
        <p>{stage.hint}</p>
        {action !== "confirm" && (
          <>
            <p>Allowed total per pickup · {feeRange}</p>
            <div className="pickup-fields">
              {items.map((item, i) => (
                <div className="collection-weight" key={item.categoryId}>
                  <label>
                    {item.categoryName} · Actual kg
                    <input
                      required
                      inputMode="decimal"
                      autoComplete="off"
                      maxLength={9}
                      placeholder="0.000"
                      value={weights[i]}
                      onChange={(e) => {
                        const next = weights.slice();
                        next[i] = e.target.value;
                        setWeights(next);
                        setError("");
                      }}
                    />
                  </label>
                  <small>
                    Estimated {(item.estimatedGrams ?? 0) / 1000} kg{" "}
                    {item.savedUnitPriceMinor != null &&
                      " · " + price(item.savedUnitPriceMinor) + " / kg"}
                  </small>
                </div>
              ))}
            </div>
            {total != null && (
              <div className="pickup-total" aria-live="polite">
                Measured fee <strong>{price(total)}</strong>
              </div>
            )}
          </>
        )}
        {action === "record" && (
          <>
            <label>
              Collection notes (optional)
              <textarea
                rows={3}
                maxLength={600}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Add information for the Customer"
              />
            </label>
            <div>
              <label>
                Collection proof (optional)
                <input
                  ref={input}
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={(e) => {
                    setProof(e.target.files?.[0]);
                    setError("");
                  }}
                />
              </label>
              <div className="pickup-file">
                <small>
                  JPEG, PNG or WebP up to 5 MiB. Visible to this Customer, the assigned Operator and
                  Admins.
                </small>
                {proof && (
                  <button
                    className="catalog-link"
                    type="button"
                    onClick={() => {
                      setProof(undefined);
                      if (input.current) input.current.value = "";
                      setError("");
                    }}
                  >
                    Remove image
                  </button>
                )}
              </div>
            </div>
          </>
        )}
        {action === "confirm" && fee != null && (
          <div>
            {items.map((item, i) => (
              <div className="pickup-line" key={i}>
                <div>
                  <strong>{item.categoryName}</strong>
                  <p>
                    {item.actualGrams != null && item.actualGrams / 1000} kg ×{" "}
                    {item.savedUnitPriceMinor != null && price(item.savedUnitPriceMinor)} / kg
                  </p>
                </div>
                <strong>{item.finalLineMinor != null && price(item.finalLineMinor)}</strong>
              </div>
            ))}
            <div className="pickup-total">
              Final fee <strong>{price(fee)}</strong>
            </div>
          </div>
        )}
        {error && (
          <div role="alert" className="notice bad">
            {error}
          </div>
        )}
        <button type="submit" className="btn primary" disabled={busy}>
          {stage.button}
        </button>
      </form>
      <dialog
        className="panel review-dialog"
        aria-labelledby="collection-title"
        ref={dialog}
        onCancel={(e) => {
          if (busy) e.preventDefault();
        }}
      >
        <h2 id="collection-title">
          {action === "record" ? "Save collected weights?" : stage.button + "?"}
        </h2>
        <p>{data.requestNumber}</p>
        {action !== "confirm" && (
          <>
            {items.map((item, i) => (
              <div className="pickup-line" key={i}>
                <strong>{item.categoryName}</strong>
                <span>{weights[i]} kg</span>
              </div>
            ))}
            {total != null && (
              <div className="pickup-total">
                Measured fee <strong>{price(total)}</strong>
              </div>
            )}
            {notes.trim() && <p>Notes · {notes}</p>}
            {proof && <p>Proof · {proof.name}</p>}
          </>
        )}
        {action === "confirm" && fee != null && (
          <div className="pickup-total">
            Final fee <strong>{price(fee)}</strong>
          </div>
        )}
        <p>{stage.warning}</p>
        <div className="home-actions">
          <button
            className="btn outline-btn"
            disabled={busy}
            onClick={() => dialog.current?.close()}
          >
            Go back
          </button>
          <button className="btn primary" disabled={busy} onClick={save}>
            {busy ? <Activity label={proof ? "Uploading proof…" : "Saving…"} /> : stage.confirm}
          </button>
        </div>
      </dialog>
    </section>
  );
}
