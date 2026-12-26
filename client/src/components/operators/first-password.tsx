"use client";

import { useState, type FormEvent } from "react";
import { AccessError, accessToken, privateEnvelope } from "@/lib/access";

export function validPassword(value: string) {
  return Array.from(value.trim()).length >= 15 && value.length <= 128;
}

export function FirstPassword() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    const currentPassword = String(fields.get("currentPassword"));
    const newPassword = String(fields.get("newPassword"));
    if (
      !validPassword(newPassword) ||
      newPassword.normalize("NFKC") === currentPassword.normalize("NFKC")
    ) {
      setError("Choose a different password with 15 to 128 characters.");
      return;
    }
    if (fields.get("confirm") !== newPassword) {
      setError("The new passwords do not match.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      await privateEnvelope(
        "/me/first-password",
        await accessToken(),
        { currentPassword, newPassword },
        "POST",
      );
      window.location.replace("/login?passwordSet=1");
    } catch (err) {
      if (err instanceof AccessError && [401, 409].includes(err.status)) {
        window.location.replace("/login");
        return;
      }
      setError(
        err instanceof AccessError && err.status === 400
          ? "Check your temporary password."
          : "Your password could not be changed. Try again.",
      );
      setBusy(false);
    }
  }
  return (
    <form className="panel edit form-stack" method="post" onSubmit={submit}>
      <h2>Replace your temporary password</h2>
      <p>Choose 15 to 128 characters. You’ll sign in again before viewing your assignments.</p>
      <label>
        Temporary password
        <span className="field">
          <input
            required
            name="currentPassword"
            type="password"
            autoComplete="current-password"
            maxLength={128}
          />
        </span>
      </label>
      <label>
        New password
        <span className="field">
          <input
            required
            name="newPassword"
            type="password"
            minLength={15}
            maxLength={128}
            autoComplete="new-password"
          />
        </span>
      </label>
      <label>
        Confirm new password
        <span className="field">
          <input
            required
            name="confirm"
            type="password"
            minLength={15}
            maxLength={128}
            autoComplete="new-password"
          />
        </span>
      </label>
      {error && (
        <p className="notice bad" role="alert">
          {error}
        </p>
      )}
      <button disabled={busy} className="btn primary">
        {busy ? "Saving…" : "Save new password"}
      </button>
    </form>
  );
}
