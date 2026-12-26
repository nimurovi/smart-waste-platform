"use client";
import { useRef, useState } from "react";
import { AccessError, accessToken, privateApi } from "@/lib/access";
import { accessMessage } from "../request-list";

export function CancelPickup({ id, number }: { id: string; number: string }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function cancel() {
    setBusy(true);
    try {
      await privateApi("/requests/" + id + "/cancel", await accessToken(), {});
      window.location.reload();
    } catch (e) {
      setBusy(false);
      dialog.current?.close();
      setError(
        e instanceof AccessError && e.status === 409
          ? "This pickup has changed or collection has started. Refresh for the latest status."
          : accessMessage(e),
      );
    }
  }
  return (
    <div>
      {error && (
        <p className="notice bad" role="alert">
          {error}
        </p>
      )}
      <button className="btn outline-btn" onClick={() => dialog.current?.showModal()}>
        Cancel pickup
      </button>
      <dialog
        ref={dialog}
        className="panel pickup-dialog"
        aria-labelledby="cancel-title"
        onCancel={(e) => {
          if (busy) e.preventDefault();
        }}
      >
        <h2 id="cancel-title">Cancel this pickup?</h2>
        <p className="description">
          {number} will remain in your history. You’ll need a new request to arrange another pickup.
        </p>
        <div className="home-actions">
          <button
            disabled={busy}
            className="btn outline-btn"
            onClick={() => dialog.current?.close()}
          >
            Keep pickup
          </button>
          <button disabled={busy} className="btn primary" onClick={cancel}>
            {busy ? "Cancelling…" : "Yes, cancel"}
          </button>
        </div>
      </dialog>
    </div>
  );
}
