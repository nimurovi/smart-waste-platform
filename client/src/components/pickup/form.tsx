"use client";

import { Activity } from "../feedback/activity";
import { useState, useRef, type FormEvent } from "react";
import Link from "next/link";
import { ArrowRight, Check, CircleCheckBig } from "lucide-react";
import { feePreview, feeWarning, feeRange } from "@/lib/fee-policy";
import { AccessError, accessToken, privateEnvelope } from "@/lib/access";
import { accessMessage } from "../request-list";
import { price } from "../catalog/types";
import type { Estimate, Location, Material, Options, Receipt } from "./types";
import { Choose, Weights, Address, Review } from "./steps";

const steps = ["Categories", "Estimates", "Pickup", "Review", "Confirmation"];
const headings = [
  "What should we collect?",
  "Estimate your waste",
  "Where and when?",
  "Review your pickup",
  "Pickup requested",
];
const emptyLocation = {
  areaId: "",
  address: "",
  preferredDate: "",
  preferredSlot: "",
  instructions: "",
};

function validateItems(items: Material[]) {
  const photos = items.flatMap((i) => (i.file ? [i.file] : []));
  if (items.some((i) => !(Number(i.estimatedKg) > 0)))
    return "Enter a weight greater than zero for each material.";
  if (photos.length > 10) return "Remove extra photos. You can attach up to 10.";
  if (photos.some((f) => !["image/jpeg", "image/png", "image/webp"].includes(f.type) || !f.size))
    return "Choose a valid JPEG, PNG or WebP photo.";
  if (photos.some((f) => f.size > 5 * 1024 * 1024)) return "Use photos up to 5 MiB each.";
}
export function PickupForm({ options }: { options: Options }) {
  const [step, setStep] = useState(0);
  const [items, setItems] = useState<Material[]>([]);
  const total = feePreview(
    items.map((i) => ({
      kg: i.estimatedKg,
      rate: options.categories.find((c) => c.id === i.categoryId)?.pricePerKgMinor,
    })),
  );
  const [pickup, setPickup] = useState<Location>(emptyLocation);
  const [review, setReview] = useState<{ estimate: Estimate; submissionId: string }>();
  const [receipt, setReceipt] = useState<Receipt>();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null);
  function go(index: number, message = "") {
    setStep(index);
    setError(message);
    requestAnimationFrame(() => heading.current?.focus());
  }
  function update(id: string, changes: Partial<Material>) {
    setItems(items.map((i) => (i.categoryId === id ? { ...i, ...changes } : i)));
  }
  async function next(e: FormEvent) {
    e.preventDefault();
    if (busy || receipt) return;
    if (!step && (!items.length || items.length > 50))
      return setError("Choose between 1 and 50 categories.");
    if (step === 1) {
      const message = validateItems(items);
      if (message) return setError(message);
      if (total == null) return setError("Check the weights and reload if a rate is missing.");
      const warning = feeWarning(total);
      if (warning) return setError(warning);
    }
    if (step < 2) return go(step + 1);
    if (!pickup.address.trim()) return setError("Enter your pickup address.");
    const draft = {
      items: items.map(({ categoryId, estimatedKg, note }) => ({ categoryId, estimatedKg, note })),
      pickup,
    };
    setBusy(true);
    setError("");
    try {
      const token = await accessToken();
      if (step === 2) {
        const { data } = await privateEnvelope<Estimate>(
          "/requests/estimate",
          token,
          draft,
          "POST",
        );
        setReview({ estimate: data, submissionId: crypto.randomUUID() });
        go(3);
      } else if (review) {
        const form = new FormData();
        form.set(
          "payload",
          JSON.stringify({
            draft,
            review: review.estimate.review,
            submissionId: review.submissionId,
          }),
        );
        for (const item of items) if (item.file) form.set("photo_" + item.categoryId, item.file);
        const { data } = await privateEnvelope<Receipt>("/requests", token, form, "POST");
        setReceipt(data);
        setItems([]);
        go(4);
      }
    } catch (err) {
      const status = err instanceof AccessError ? err.status : 0;
      if (status === 401 || status === 403) setError(accessMessage(err));
      else if (status === 409)
        go(2, "The pickup or price changed. Review the updated estimate before submitting.");
      else if (status === 422)
        go(
          2,
          "Check the date, slot and area. Reload to see current rates. The total must be ৳10 to ৳500,000.",
        );
      else if (status === 413 || status === 415)
        go(1, "Replace invalid photos with JPEG, PNG or WebP images up to 5 MiB.");
      else if (status === 400)
        setError("Check the weights, date, address and any photos, then try again.");
      else if (status === 502 && step === 3 && items.some((i) => i.file))
        setError("Photo upload failed. Retry or go back and remove the photo.");
      else
        setError(
          step === 3
            ? "We couldn’t confirm the result. Retry here with the same details or check My requests."
            : "We couldn’t get an estimate. Try again.",
        );
    } finally {
      setBusy(false);
    }
  }
  if (!options.categories.length || !options.areas.length)
    return (
      <div className="panel empty">
        <h2>Pickups are currently unavailable</h2>
        <p>
          There are no active {options.categories.length ? "service areas" : "waste categories"}.
          Please check back later.
        </p>
        <Link className="catalog-link" href="/dashboard">
          Return to overview
        </Link>
      </div>
    );
  return (
    <section className="panel pickup">
      <ol aria-label="Pickup progress" className="pickup-progress">
        {steps.map((label, i) => (
          <li key={label} aria-current={step === i ? "step" : undefined} data-done={i < step}>
            <span>{i < step ? <Check size={16} /> : i + 1}</span>
            {label}
          </li>
        ))}
      </ol>
      <h2 tabIndex={-1} ref={heading}>
        {headings[step]}
      </h2>
      {receipt ? (
        <div role="status" className="pickup-success">
          <CircleCheckBig size={38} />
          <strong>{receipt.requestNumber}</strong>
          <p>We received your request. The Admin team will review it before scheduling.</p>
          <p>Estimated fee · {price(receipt.estimatedFeeMinor)}</p>
          <Link className="btn primary" href={"/dashboard/requests/" + receipt.id}>
            View details <ArrowRight size={17} />
          </Link>
          <Link className="catalog-link" href="/dashboard/requests">
            My requests
          </Link>
        </div>
      ) : (
        <form onSubmit={next} aria-busy={busy}>
          <fieldset disabled={busy} className="pickup-stack">
            {step === 0 && (
              <Choose categories={options.categories} items={items} change={setItems} />
            )}
            {step === 1 && (
              <>
                <p>Both the estimate and the measured fee must be {feeRange} per pickup.</p>
                <Weights categories={options.categories} items={items} update={update} />
                {total != null && (
                  <div className="pickup-total" aria-live="polite">
                    Estimated fee <strong>{price(total)}</strong>
                  </div>
                )}
              </>
            )}
            {step === 2 && <Address options={options} pickup={pickup} change={setPickup} />}
            {step === 3 && review && <Review estimate={review.estimate} items={items} />}
            {error && (
              <p className="notice bad" role="alert">
                {error}
              </p>
            )}
            <div className="pickup-actions">
              {step > 0 && (
                <button className="btn outline-btn" type="button" onClick={() => go(step - 1)}>
                  Back
                </button>
              )}
              <button type="submit" className="btn primary">
                {busy ? (
                  <Activity
                    label={step === 2 ? "Calculating…" : items.some((i) => i.file)
                      ? "Uploading photos…" : "Submitting…"}
                  />
                ) : (
                  <>
                    {step === 3 ? "Submit request" : step === 2 ? "Review pickup" : "Continue"}
                    <ArrowRight size={17} />
                  </>
                )}
              </button>
            </div>
          </fieldset>
        </form>
      )}
    </section>
  );
}
