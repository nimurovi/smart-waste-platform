"use client";
import { useState, type FormEvent } from "react";
import { Mail, Phone, UserRound } from "lucide-react";
import { accessToken, privateApi, type Viewer } from "@/lib/access";
import { ProfilePhoto } from "./profile-photo";
import "./profile.css";
import { accessMessage } from "./request-list";

export function Profile({ viewer }: { viewer: Viewer }) {
  const [message, setMessage] = useState("");
  const [saving, setSaving] = useState(false);
  const [editingPhoto, setEditingPhoto] = useState(false);
  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving || editingPhoto) return;
    const values = new FormData(event.currentTarget);
    const name = String(values.get("name")).trim();
    const phone = String(values.get("phone")).trim();
    if (!name) {
      setMessage("Enter your full name.");
      return;
    }
    setSaving(true);
    setMessage("");
    try {
      await privateApi<Viewer>("/me", await accessToken(), { name, phone });
      window.location.replace("/dashboard/profile?saved=1");
    } catch (e) {
      setMessage(accessMessage(e));
      setSaving(false);
    }
  }
  return (
    <div className="profile-layout">
      <ProfilePhoto viewer={viewer} savingContact={saving} onEditing={setEditingPhoto} />
      <form method="post" className="panel form-stack profile-contact" onSubmit={save}>
        <h2>Contact details</h2>
        <label>
          Full name
          <span className="field">
            <UserRound />
            <input
              name="name"
              defaultValue={viewer.name}
              autoComplete="name"
              maxLength={100}
              required
            />
          </span>
        </label>
        <label>
          Phone number
          <span className="field">
            <Phone />
            <input
              name="phone"
              type="tel"
              defaultValue={viewer.phone}
              autoComplete="tel"
              required
              pattern="[+]?[0-9]{7,15}"
              title="7 to 15 digits, optionally starting with +"
            />
          </span>
        </label>
        <label>
          Email address
          <span className="field">
            <Mail />
            <input type="email" value={viewer.email} readOnly />
          </span>
        </label>
        {message && (
          <p className="notice bad" role="alert">
            {message}
          </p>
        )}
        {editingPhoto && (
          <p className="profile-hint">Finish the photo change before saving contact details.</p>
        )}
        <button className="btn primary" disabled={saving || editingPhoto}>
          {saving ? "Saving…" : "Save changes"}
        </button>
      </form>
    </div>
  );
}
