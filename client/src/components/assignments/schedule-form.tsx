"use client";

import { useRef, useState, type FormEvent } from "react";
import { CalendarCheck } from "lucide-react";
import { AccessError, accessToken, privateApi } from "@/lib/access";
import { accessMessage } from "../request-list";
import type { Options } from "../pickup/types";
import type { Details } from "../pickup/pages";

export type ScheduleOptions = Pick<Options, "today" | "hour" | "slots"> & { version: number };

export function ScheduleForm({
  id,
  number,
  options,
  preference,
}: {
  id: string;
  number: string;
  options: ScheduleOptions;
  preference: Details["pickup"];
}) {
  const { slots, today, hour, version } = options;
  const preferredDate = preference?.preferredDate ?? "";
  const preferredSlot = preference?.preferredSlot;
  function available(date: string, start: number) {
    return date > today || (date === today && start > hour);
  }
  const preferredAvailable = slots.some(
    (s) => s.id === preferredSlot && available(preferredDate, s.start),
  );
  const [date, setDate] = useState(preferredAvailable ? preferredDate : "");
  const [slot, setSlot] = useState(preferredAvailable ? (preferredSlot ?? "") : "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const dialog = useRef<HTMLDialogElement>(null);
  const selected = slots.find((s) => s.id === slot && available(date, s.start));
  function review(e: FormEvent) {
    e.preventDefault();
    setError("");
    if (!selected) return setError("Choose a future time slot in Dhaka.");
    dialog.current?.showModal();
  }
  async function save() {
    if (busy || !selected) return;
    setBusy(true);
    try {
      await privateApi("/operator/requests/" + id + "/schedule", await accessToken(), {
        confirmedDate: date,
        confirmedSlot: slot,
        version,
      });
      window.location.reload();
    } catch (e) {
      setBusy(false);
      dialog.current?.close();
      const status = e instanceof AccessError ? e.status : 0;
      if (status === 401 || status === 403) setError(accessMessage(e));
      else if (status === 404)
        setError("This request is no longer assigned to you. Return to Assigned requests.");
      else if (status === 409)
        setError("The request has changed. Refresh to see its current schedule.");
      else if (status === 400 || status === 422)
        setError("Select a valid future date and time in Dhaka.");
      else
        setError(
          "We couldn’t confirm the result. Refresh to check the request before trying again.",
        );
    }
  }
  return (
    <section className="panel pickup schedule-form">
      <h2>Schedule pickup</h2>
      <p>
        Customer preference ·{" "}
        <strong>
          {preferredDate} {preference?.preferredSlotLabel}
        </strong>
      </p>
      {preferredDate && !preferredAvailable && (
        <p className="notice">The preferred slot is no longer available. Choose a future slot.</p>
      )}
      <form className="pickup-stack" onSubmit={review}>
        <div className="pickup-fields">
          <label>
            Confirmed pickup date
            <input
              required
              type="date"
              min={today}
              value={date}
              onChange={(e) => {
                setDate(e.target.value);
                setSlot("");
                setError("");
              }}
            />
          </label>
          <label>
            Time slot (Dhaka)
            <select
              required
              value={slot}
              disabled={!date}
              onChange={(e) => {
                setSlot(e.target.value);
                setError("");
              }}
            >
              <option value="">Choose a time</option>
              {slots.map((s) => (
                <option key={s.id} disabled={!available(date, s.start)} value={s.id}>
                  {s.label}
                </option>
              ))}
            </select>
          </label>
        </div>
        {date === today && slots.every((s) => s.start <= hour) && (
          <p role="status">Today’s slots have started. Choose a later date.</p>
        )}
        {error && (
          <p role="alert" className="notice bad">
            {error}{" "}
            <button type="button" className="catalog-link" onClick={() => window.location.reload()}>
              Refresh
            </button>
          </p>
        )}
        <button className="btn primary" disabled={busy || !selected}>
          <CalendarCheck size={18} />
          Review schedule
        </button>
      </form>
      <dialog
        className="panel review-dialog"
        ref={dialog}
        aria-labelledby="schedule-title"
        onCancel={(e) => {
          if (busy) e.preventDefault();
        }}
      >
        <h2 id="schedule-title">Confirm pickup time?</h2>
        <p>{number}</p>
        <p>
          <strong>
            {date} · {selected?.label}
          </strong>
        </p>
        <p>
          We’ll notify the Customer of this time in Dhaka. This pickup can only be scheduled once.
        </p>
        <div className="home-actions">
          <button
            className="btn outline-btn"
            disabled={busy}
            onClick={() => dialog.current?.close()}
          >
            Go back
          </button>
          <button className="btn primary" disabled={busy} onClick={save}>
            {busy ? "Saving…" : "Confirm schedule"}
          </button>
        </div>
      </dialog>
    </section>
  );
}
