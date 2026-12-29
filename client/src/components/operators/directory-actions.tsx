"use client";

import { Activity } from "../feedback/activity";

import Image from "next/image";
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import {
  ChevronRight,
  UserPlus,
  Pencil,
  Trash2,
  ShieldCheck,
  X,
  UserRoundMinus,
} from "lucide-react";
import { accessToken, AccessError, privateEnvelope } from "@/lib/access";
import { type Detail, type Operator, initials, path } from "./types";
import { validPassword } from "./first-password";

type Mode = "new" | "view" | "edit" | "delete" | "status" | "removePhoto";
type State = { mode: Mode; item?: Detail; page: number; pages: number; total: number };
const empty: State = { mode: "new", page: 1, pages: 0, total: 0 };
const titles = {
  new: "Add Operator",
  view: "Operator details",
  edit: "Edit Operator",
  delete: "Delete unused account?",
  status: "Change account access?",
  removePhoto: "Remove profile photo?",
};

function Modal({
  title,
  busy,
  close,
  children,
}: {
  title: string;
  busy: boolean;
  close: () => void;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const box = ref.current!;
    box.showModal();
    return () => box.close();
  }, []);
  return (
    <dialog
      className="operator-modal"
      ref={ref}
      aria-label={title}
      onCancel={(e) => {
        e.preventDefault();
        if (!busy) close();
      }}
    >
      <header>
        <h2>{title}</h2>
        <button aria-label="Close" className="op-close" disabled={busy} onClick={close}>
          <X size={20} />
        </button>
      </header>
      {children}
    </dialog>
  );
}

function ContactForm({
  item,
  busy,
  save,
}: {
  item?: Detail | undefined;
  busy: boolean;
  save: (e: FormEvent<HTMLFormElement>) => void;
}) {
  return (
    <form className="form-stack" method="post" autoComplete="off" onSubmit={save}>
      <label>
        Full name
        <span className="field">
          <input
            name="name"
            required
            maxLength={100}
            defaultValue={item?.name}
            placeholder="Operator’s full name"
          />
        </span>
      </label>
      <label>
        Email address
        <span className="field">
          <input
            name="email"
            type="email"
            required
            maxLength={254}
            defaultValue={item?.email}
            readOnly={!!item}
            placeholder="name@example.com"
          />
        </span>
      </label>
      <label>
        Phone number
        <span className="field">
          <input
            name="phone"
            type="tel"
            required
            defaultValue={item?.phone}
            pattern="[+]?[0-9]{7,15}"
            title="7 to 15 digits, optionally starting with +"
            placeholder="+880"
          />
        </span>
      </label>
      {!item && (
        <label>
          Temporary password
          <span className="field">
            <input
              name="password"
              type="password"
              required
              minLength={15}
              maxLength={128}
              autoComplete="new-password"
            />
          </span>
          <span className="explain">
            Use 15 to 128 characters. Share it privately. The Operator must replace it at first
            login.
          </span>
        </label>
      )}
      <button className="btn primary" disabled={busy}>
        {item ? "Save changes" : "Create Operator"}
      </button>
    </form>
  );
}

function Contact({ item }: { item: Detail }) {
  const [failed, setFailed] = useState("");
  return (
    <div className="op-contact">
      {item.photoUrl && item.photoUrl !== failed ? (
        <Image
          src={item.photoUrl}
          alt=""
          width={60}
          height={60}
          unoptimized
          referrerPolicy="no-referrer"
          onError={() => setFailed(item.photoUrl ?? "")}
        />
      ) : (
        <span className="op-avatar">{initials(item.name)}</span>
      )}
      <div>
        <h3>{item.name}</h3>
        <p>{item.email}</p>
        <p>{item.phone}</p>
        {failed && failed === item.photoUrl && (
          <p>Photo unavailable. Reopen the details to retry.</p>
        )}
      </div>
    </div>
  );
}

function DirectoryRows({
  rows,
  busy,
  view,
}: {
  rows: Operator[];
  busy: boolean;
  view: (id: string) => void;
}) {
  return (
    <div className="op-rows">
      <div className="op-row op-head">
        <span>Operator</span>
        <span>Phone</span>
        <span>Status</span>
        <span>Added</span>
      </div>
      {rows.map((row) => (
        <button
          key={row.id}
          disabled={busy}
          className="op-row"
          aria-label={"View " + row.name}
          onClick={() => view(row.id)}
        >
          <span className="op-who">
            <span className="op-avatar">{initials(row.name)}</span>
            <span>
              <strong>{row.name}</strong>
              <small>{row.email}</small>
            </span>
          </span>
          <span>{row.phone || "—"}</span>
          <span>
            <span className={row.isActive ? "op-state" : "op-state off"}>
              {row.isActive ? "Active" : "Inactive"}
            </span>
            {row.pendingSetup && <small>Setup pending</small>}
          </span>
          <span>{new Date(row.createdAt).toLocaleDateString("en-GB", { timeZone: "UTC" })}</span>
          <ChevronRight size={17} />
        </button>
      ))}
    </div>
  );
}

export function DirectoryActions({ rows }: { rows?: Operator[] }) {
  const [state, setState] = useState<State | null>(null);
  const [pending, setPending] = useState("");
  const busy = Boolean(pending);
  const [error, setError] = useState("");
  const [info, setInfo] = useState("");
  const item = state?.item;
  const url = path + "/" + item?.id;

  function change(mode: Mode) {
    setError("");
    setInfo("");
    setState({ ...(state ?? empty), mode });
  }

  async function run(task: () => Promise<void>, label = "Saving changes…") {
    if (busy) return;
    setError("");
    setInfo("");
    setPending(label);
    try {
      await task();
    } catch (err) {
      if (err instanceof AccessError) {
        if (err.status === 401) {
          window.location.replace("/unauthorized");
          return;
        }
        if (err.status === 403) {
          window.location.replace("/access-denied");
          return;
        }
        if (err.status === 409) {
          setError("This email is already registered.");
          return;
        }
        if (err.status === 404) {
          setError("Operator unavailable. Refresh the directory.");
          return;
        }
        if (err.status === 400) {
          setError("Check the information and try again.");
          return;
        }
        if (err.status === 415 || err.status === 413) {
          setError("Use a JPEG, PNG or WebP photo up to 5 MiB.");
          return;
        }
        if (err.status === 502 && label === "Uploading photo…") {
          setError("Photo upload failed. Please try again.");
          return;
        }
      }
      setError("Unable to finish. Refresh the directory and check the account before retrying.");
    } finally {
      setPending("");
    }
  }

  async function details(id: string, page = 1) {
    const result = await privateEnvelope<Detail>(
      path + "/" + id + "?limit=5&page=" + page,
      await accessToken(),
    );
    setState({
      mode: "view",
      item: result.data,
      page,
      total: result.meta?.total ?? 0,
      pages: result.meta?.totalPages ?? 0,
    });
  }

  function finish(note: string) {
    const target = new URL(
      note === "created" ? path : window.location.href,
      window.location.origin,
    );
    target.searchParams.set("note", note);
    if (note === "deleted") target.searchParams.delete("page");
    window.location.replace(target.href);
  }

  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const name = String(data.get("name")).trim();
    const phone = String(data.get("phone")).trim();
    const email = String(data.get("email")).trim().toLowerCase();
    const password = String(data.get("password"));
    if (
      !name ||
      !/^\+?\d{7,15}$/.test(phone) ||
      (!item && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email))
    ) {
      setError("Enter a full name, valid email and phone number.");
      return;
    }
    if (!item && !validPassword(password)) {
      setError("Use 15 to 128 characters for the temporary password.");
      return;
    }
    void run(async () => {
      if (item) {
        await privateEnvelope(url, await accessToken(), { name, phone }, "PATCH");
        finish("edited");
      } else {
        await privateEnvelope(path, await accessToken(), { name, phone, email, password }, "POST");
        finish("created");
      }
    });
  }

  function photo(file?: File) {
    if (!item) return;
    if (
      file &&
      (!["image/jpeg", "image/png", "image/webp"].includes(file.type) ||
        !file.size ||
        file.size > 5 * 1024 * 1024)
    ) {
      setError("Use a JPEG, PNG or WebP photo up to 5 MiB.");
      return;
    }
    void run(async () => {
      const form = new FormData();
      if (file) form.set("image", file);
      await privateEnvelope(
        url + "/photo",
        await accessToken(),
        file ? form : undefined,
        file ? "PUT" : "DELETE",
      );
      setPending("Refreshing Operator details…");
      await details(item.id, state?.page);
      setInfo(file ? "Photo updated." : "Photo removed.");
    }, file ? "Uploading photo…" : "Removing photo…");
  }

  function confirmAction() {
    if (!item) return;
    if (state?.mode === "removePhoto") {
      photo();
      return;
    }
    void run(async () => {
      if (state?.mode === "delete") {
        const result = await privateEnvelope<{ action: string }>(
          url,
          await accessToken(),
          undefined,
          "DELETE",
        );
        finish(result.data.action);
      } else {
        await privateEnvelope(
          url + "/status",
          await accessToken(),
          { isActive: !item.isActive },
          "PATCH",
        );
        finish(item.isActive ? "deactivated" : "activated");
      }
    });
  }

  const statusLabel = item?.isActive ? "Deactivate" : "Activate";
  const notices = (
    <>
      {busy && (
        <p className="op-message">
          <Activity label={pending} />
        </p>
      )}
      {error && (
        <p className="notice bad" role="alert">
          {error}
        </p>
      )}
      {info && (
        <p className="notice" role="status">
          {info}
        </p>
      )}
    </>
  );

  return (
    <>
      {rows ? (
        <DirectoryRows
          rows={rows}
          busy={busy}
          view={(id) => void run(() => details(id), "Loading Operator details…")}
        />
      ) : (
        <button className="btn op-add" onClick={() => change("new")}>
          <UserPlus size={18} /> Add Operator
        </button>
      )}
      {!state && notices}
      {state && (
        <Modal
          title={titles[state.mode]}
          busy={busy}
          close={() => {
            setError("");
            setInfo("");
            setState(null);
          }}
        >
          {notices}
          {(state.mode === "new" || state.mode === "edit") && (
            <ContactForm item={item} busy={busy} save={save} />
          )}
          {item && state.mode === "view" && (
            <>
              <Contact item={item} />
              <div className="op-tools">
                <button disabled={busy} onClick={() => change("edit")}>
                  <Pencil size={15} />
                  Edit
                </button>
                <button disabled={busy} onClick={() => change("status")}>
                  {item.isActive ? <UserRoundMinus size={16} /> : <ShieldCheck size={16} />}
                  {statusLabel}
                </button>
                {!item.hasHistory && (
                  <button disabled={busy} className="danger" onClick={() => change("delete")}>
                    <Trash2 size={15} />
                    Delete
                  </button>
                )}
              </div>
              {item.hasHistory && (
                <p className="explain">
                  This account has collection history. You can deactivate it to keep its records.
                </p>
              )}
              {item.pendingSetup && (
                <p className="explain">
                  The Operator still needs to change their temporary password.
                </p>
              )}
              <details className="op-photo">
                <summary>Profile photo</summary>
                <label>
                  JPEG, PNG or WebP up to 5 MiB
                  <input
                    type="file"
                    aria-label="Upload profile photo"
                    accept="image/png,image/jpeg,image/webp"
                    disabled={busy}
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (file) photo(file);
                      e.target.value = "";
                    }}
                  />
                </label>
                {item.photoUrl && (
                  <button className="danger" disabled={busy} onClick={() => change("removePhoto")}>
                    Remove photo
                  </button>
                )}
              </details>
              <div className="op-stats">
                <div>
                  Assigned<b>{state.total}</b>
                </div>
                <div>
                  Scheduled<b>{item.counts.SCHEDULED ?? 0}</b>
                </div>
                <div>
                  Completed<b>{item.counts.COMPLETED ?? 0}</b>
                </div>
                <div>
                  Collected<b>{item.collectedGrams / 1000} kg</b>
                </div>
              </div>
              <h3>Assigned requests</h3>
              {!item.records.length && <p className="explain">No assigned requests yet.</p>}
              {item.records.map((row) => (
                <div key={row._id} className="op-request">
                  <strong>{row.requestNumber}</strong>
                  <span>{row.pickup?.areaName}</span>
                  <span>{row.requestStatus.replaceAll("_", " ").toLowerCase()}</span>
                </div>
              ))}
              {state.pages > 1 && (
                <div className="pagination">
                  <button
                    className="btn outline-btn"
                    disabled={busy || state.page <= 1}
                    onClick={() => run(() => details(item.id, state.page - 1), "Loading assignments…")}
                  >
                    Previous
                  </button>
                  <span>
                    {state.page} / {state.pages}
                  </span>
                  <button
                    className="btn outline-btn"
                    disabled={busy || state.page >= state.pages}
                    onClick={() => run(() => details(item.id, state.page + 1), "Loading assignments…")}
                  >
                    Next
                  </button>
                </div>
              )}
            </>
          )}
          {item && ["delete", "status", "removePhoto"].includes(state.mode) && (
            <>
              <p>
                <strong>{item.name}</strong> · {item.email}
              </p>
              <p className="explain">
                {state.mode === "delete"
                  ? "This permanently deletes the account. If collection history exists, the account will be deactivated instead."
                  : state.mode === "removePhoto"
                    ? "The current photo will be removed from the account."
                    : item.isActive
                      ? "This signs the Operator out and blocks new logins. Their records will be kept."
                      : "This lets the Operator sign in again."}
              </p>
              <div className="op-tools">
                <button disabled={busy} onClick={() => change("view")}>
                  Cancel
                </button>
                <button disabled={busy} className="confirm" onClick={confirmAction}>
                  {state.mode === "delete"
                    ? "Delete account"
                    : state.mode === "removePhoto"
                      ? "Remove photo"
                      : statusLabel}
                </button>
              </div>
            </>
          )}
        </Modal>
      )}
    </>
  );
}
