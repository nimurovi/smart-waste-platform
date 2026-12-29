"use client";

import { Activity } from "./feedback/activity";

import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import Image from "next/image";
import { Camera, Check, LockKeyhole, Trash2 } from "lucide-react";
import { accessToken, privateEnvelope, AccessError, type Viewer } from "@/lib/access";
import { accessMessage } from "./request-list";
import { AccountAvatar } from "./account-avatar";

type Props = { viewer: Viewer; savingContact: boolean; onEditing: (editing: boolean) => void };
type Draft = { file: File; url: string };
function errorMessage(error: unknown) {
  if (error instanceof AccessError) {
    if (error.status === 401 || error.status === 403) return accessMessage(error);
    if (error.status === 409 || error.status === 404)
      return "Your profile changed. Refresh before trying again.";
    if (error.status === 413) return "Choose a photo up to 5 MiB.";
    if (error.status === 400 || error.status === 415)
      return "Choose a valid JPEG, PNG or WebP image.";
  }
  return "We couldn’t update your photo. Check your connection and try again.";
}

export function ProfilePhoto({ viewer, savingContact, onEditing }: Props) {
  const input = useRef<HTMLInputElement>(null);
  const router = useRouter();
  const [refreshing, startTransition] = useTransition();
  const [draft, setDraft] = useState<Draft | null>(null);
  const [removing, setRemoving] = useState(false);
  const [pending, setPending] = useState("");
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const busy = !!pending || refreshing;
  const disabled = busy || savingContact;
  const saved = !!viewer.photoVersion;
  useEffect(
    () => () => {
      if (draft) URL.revokeObjectURL(draft.url);
    },
    [draft],
  );

  function cancel() {
    setDraft(null);
    setRemoving(false);
    onEditing(false);
    setError("");
    setNotice("");
  }

  async function choose(file: File) {
    cancel();
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      setError("Choose a JPEG, PNG or WebP image.");
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setError("Choose a photo up to 5 MiB.");
      return;
    }
    setPending("Checking photo…");
    onEditing(true);
    const url = URL.createObjectURL(file);
    try {
      const image = new window.Image();
      image.src = url;
      await image.decode();
      setDraft({ file, url });
    } catch {
      URL.revokeObjectURL(url);
      setError("This image could not be opened. Choose another photo.");
      onEditing(false);
    } finally {
      setPending("");
    }
  }

  async function save() {
    if (disabled || (!draft && !removing)) return;
    setError("");
    setNotice("");
    setPending(removing ? "Removing photo…" : "Uploading photo…");
    try {
      const form = draft ? new FormData() : undefined;
      if (form && draft) form.set("image", draft.file);
      const path = "/me/photo?version=" + encodeURIComponent(viewer.photoVersion ?? viewer.id);
      const { data } = await privateEnvelope<{ cleanupPending: boolean }>(
        path,
        await accessToken(),
        form,
        removing ? "DELETE" : "PUT",
      );
      setDraft(null);
      setRemoving(false);
      setNotice(
        (removing ? "Photo removed." : "Photo saved.") +
          (data.cleanupPending ? " Storage cleanup needs attention. Please contact support." : ""),
      );
      startTransition(() => router.refresh());
      onEditing(false);
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setPending("");
    }
  }

  return (
    <section className="panel profile-photo" aria-labelledby="photo-title">
      <h2 id="photo-title">Profile photo</h2>
      <div className="profile-portrait" aria-hidden="true">
        {draft ? (
          <Image unoptimized width={144} height={144} src={draft.url} alt="" />
        ) : (
          <AccountAvatar name={viewer.name} version={viewer.photoVersion} />
        )}
      </div>
      <p className="profile-privacy">
        <LockKeyhole size={14} aria-hidden />
        Only visible to you
      </p>
      <p className="profile-hint" id="photo-hint">
        {removing
          ? "Remove this photo and show your initial instead?"
          : draft
            ? "Preview your photo before saving."
            : "Optional · JPEG, PNG or WebP up to 5 MiB"}
      </p>
      <input
        ref={input}
        type="file"
        hidden
        accept="image/jpeg,image/png,image/webp"
        aria-label="Profile photo file"
        disabled={disabled}
        onChange={(e) => {
          const file = e.currentTarget.files?.[0];
          e.currentTarget.value = "";
          if (file) void choose(file);
        }}
      />
      <div className="profile-actions" aria-busy={busy}>
        {draft || removing ? (
          <>
            <button
              type="button"
              className={"btn " + (removing ? "profile-delete" : "primary")}
              onClick={save}
              disabled={disabled}
            >
              {pending ? <Activity label={pending} /> : removing ? "Confirm removal" : "Save photo"}
            </button>
            <button type="button" className="profile-text" onClick={cancel} disabled={disabled}>
              Cancel
            </button>
          </>
        ) : (
          <>
            <button
              type="button"
              className="btn outline-btn"
              onClick={() => input.current?.click()}
              aria-describedby="photo-hint"
              disabled={disabled}
            >
              <Camera size={18} aria-hidden />
              {pending || (saved ? "Change photo" : "Add photo")}
            </button>
            {saved && (
              <button
                type="button"
                className="profile-text danger"
                disabled={disabled}
                onClick={() => {
                  setError("");
                  setNotice("");
                  setRemoving(true);
                  onEditing(true);
                }}
              >
                <Trash2 size={16} aria-hidden /> Remove photo
              </button>
            )}
          </>
        )}
      </div>
      <div role="status" className="profile-feedback">
        {pending ? (
          <span className="sr-only">{pending}</span>
        ) : notice && (
          <>
            <Check size={16} aria-hidden />
            {notice}
          </>
        )}
      </div>
      {error && (
        <p className="notice bad" role="alert">
          {error}
        </p>
      )}
    </section>
  );
}
