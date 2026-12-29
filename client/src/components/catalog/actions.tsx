"use client";

import { Activity } from "../feedback/activity";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { ChevronRight, CirclePower, Pencil, Plus, Trash2, X } from "lucide-react";
import { accessToken, privateEnvelope, AccessError } from "@/lib/access";
import { catalogs, price, type Kind, type Entry } from "./types";
import { CatalogForm } from "./form";

type Mode = "create" | "details" | "edit" | "status" | "delete";
const date = (value: string) => new Date(value).toLocaleDateString("en-GB", { timeZone: "UTC" });
function Status({ active }: { active: boolean }) {
  return (
    <span className={active ? "op-state" : "op-state off"}>{active ? "Active" : "Inactive"}</span>
  );
}

function Panel({
  title,
  busy,
  close,
  children,
}: {
  title: string;
  busy: boolean;
  close: () => void;
  children: React.ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const modal = ref.current!;
    modal.showModal();
    return () => modal.close();
  }, []);
  useEffect(() => {
    ref.current?.scrollTo(0, 0);
  }, [title]);
  return (
    <dialog
      ref={ref}
      className="operator-modal catalog-modal"
      aria-label={title}
      onCancel={(event) => {
        event.preventDefault();
        if (!busy) close();
      }}
    >
      <header>
        <h2>{title}</h2>
        <button className="op-close" aria-label="Close" disabled={busy} onClick={close}>
          <X size={18} />
        </button>
      </header>
      {children}
    </dialog>
  );
}

function Thumb({ row, kind }: { row: Entry; kind: Kind }) {
  const Icon = catalogs[kind].icon;
  return row.imageUrl ? (
    <Image src={row.imageUrl} width={60} height={60} alt="" unoptimized />
  ) : (
    <span className="catalog-symbol">
      <Icon size={21} />
    </span>
  );
}
function Rows({
  items,
  kind,
  busy,
  open,
}: {
  items: Entry[];
  kind: Kind;
  busy: boolean;
  open: (id: string) => void;
}) {
  return (
    <div className="catalog-list">
      <div className="catalog-row catalog-label">
        <span>Name</span>
        <span>{kind === "categories" ? "Price / kg" : "City or district"}</span>
        <span>Status</span>
        <span>Updated</span>
      </div>
      {items.map((row) => (
        <button
          className="catalog-row"
          key={row.id}
          disabled={busy}
          onClick={() => open(row.id)}
          aria-label={"View " + row.name}
        >
          <span className="catalog-item">
            <Thumb row={row} kind={kind} />
            <span>
              <strong>{row.name}</strong>
              <small>
                {row.pricePerKgMinor === 0
                  ? "Rate required before booking"
                  : row.description || row.cityOrDistrict}
              </small>
            </span>
          </span>
          <span>
            {row.pricePerKgMinor !== undefined
              ? price(row.pricePerKgMinor)
              : row.cityOrDistrict || "—"}
          </span>
          <span>
            <Status active={row.active} />
          </span>
          <span>{date(row.updatedAt)}</span>
          <ChevronRight size={18} />
        </button>
      ))}
    </div>
  );
}
export function CatalogActions({ kind, items }: { kind: Kind; items?: Entry[] }) {
  const [item, setItem] = useState<Entry>();
  const [mode, setMode] = useState<Mode>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const noun = catalogs[kind].singular;
  const path = "/admin/" + kind;
  const status = item?.active ? "Deactivate" : "Activate";
  const titles = {
    create: "Add " + noun,
    edit: "Edit " + noun,
    details: catalogs[kind].title,
    status: status + " " + noun + "?",
    delete: "Delete " + noun + "?",
  };
  function change(next?: Mode) {
    setError("");
    setMode(next);
  }
  async function run(action: () => Promise<void>, uploading = false) {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      await action();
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
        if (err.status === 400) {
          setError("Check the required fields and try again.");
          return;
        }
        if (err.status === 404) {
          setError("Entry unavailable. Refresh the directory.");
          return;
        }
        if (err.status === 409) {
          setError(
            "This name is already in use or the entry changed. Check the name and refresh the list.",
          );
          return;
        }
        if ([415, 413].includes(err.status)) {
          setError("Use a valid JPEG, PNG or WebP up to 5 MiB.");
          return;
        }
        if (err.status === 502 && uploading) {
          setError("Image upload failed. Check your connection and try again.");
          return;
        }
      }
      setError("Could not complete this action. Refresh the list before retrying.");
    } finally {
      setBusy(false);
    }
  }
  function open(id: string) {
    void run(async () => {
      const response = await privateEnvelope<Entry>(path + "/" + id, await accessToken());
      setItem(response.data);
      change("details");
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
  function save(data: object) {
    void run(async () => {
      await privateEnvelope(
        item ? path + "/" + item.id : path,
        await accessToken(),
        data,
        item ? "PATCH" : "POST",
      );
      finish(item ? "edited" : "created");
    }, data instanceof FormData && data.has("image"));
  }
  function confirm() {
    if (!item) return;
    void run(async () => {
      const url = path + "/" + item.id;
      if (mode === "delete") {
        const result = await privateEnvelope<{ action: string }>(
          url,
          await accessToken(),
          { revision: item.revision },
          "DELETE",
        );
        finish(result.data.action);
      } else {
        await privateEnvelope(
          url + "/status",
          await accessToken(),
          { active: !item.active, revision: item.revision },
          "PATCH",
        );
        finish(item.active ? "deactivated" : "activated");
      }
    });
  }
  const alert = error && (
    <p className="notice bad" role="alert">
      {error}
    </p>
  );
  return (
    <>
      {items ? (
        <Rows items={items} kind={kind} busy={busy} open={open} />
      ) : (
        <button
          className="btn op-add"
          onClick={() => {
            setItem(undefined);
            change("create");
          }}
        >
          <Plus size={19} />
          Add {noun}
        </button>
      )}
      {!mode && (busy ? <Activity label={"Loading " + noun + " details…"} /> : alert)}
      {mode && (
        <Panel title={titles[mode]} busy={busy} close={() => change()}>
          {(mode === "create" || mode === "edit") && (
            <CatalogForm kind={kind} item={item} busy={busy} submit={save} />
          )}
          {mode === "details" && item && (
            <>
              {item.imageUrl && (
                <Image
                  className="catalog-detail-image"
                  src={item.imageUrl}
                  width={500}
                  height={200}
                  unoptimized
                  alt={item.name}
                />
              )}
              <div className="catalog-head">
                <h3>{item.name}</h3>
                <Status active={item.active} />
              </div>
              {item.cityOrDistrict && <p className="explain">{item.cityOrDistrict}</p>}
              {item.description && <p className="catalog-copy">{item.description}</p>}
              {item.acceptedExamples && (
                <>
                  <h3>Accepted waste</h3>
                  <ul className="catalog-tags">
                    {item.acceptedExamples.map((s) => (
                      <li key={s}>{s}</li>
                    ))}
                  </ul>
                </>
              )}
              {item.pricePerKgMinor === 0 && (
                <p className="notice bad">
                  Hidden from new pickups. Edit the price to at least ৳0.01 per kg. Existing
                  requests keep their saved rates.
                </p>
              )}
              {item.pricePerKgMinor !== undefined && (
                <p className="catalog-rate">{price(item.pricePerKgMinor)} per kg</p>
              )}
              {item.inUse && (
                <p className="explain">
                  This {noun} has collection records. Deactivation preserves its history.
                </p>
              )}
              <div className="op-tools">
                <button onClick={() => change("edit")}>
                  <Pencil size={16} />
                  Edit
                </button>
                <button
                  disabled={!item.active && item.pricePerKgMinor === 0}
                  onClick={() => change("status")}
                >
                  <CirclePower size={16} />
                  {status}
                </button>
                {!item.inUse && (
                  <button className="danger" onClick={() => change("delete")}>
                    <Trash2 size={16} />
                    Delete
                  </button>
                )}
              </div>
            </>
          )}
          {item && (mode === "status" || mode === "delete") && (
            <>
              <strong>{item.name}</strong>
              <p className="explain">
                {mode === "delete"
                  ? "Unused entries will be permanently deleted. If a pickup uses this entry, it will be deactivated instead."
                  : item.active
                    ? "This entry will be hidden from new selections. Existing records will be kept."
                    : "This entry will be available for new selections."}
              </p>
              <div className="op-tools">
                <button disabled={busy} onClick={() => change("details")}>
                  Cancel
                </button>
                <button disabled={busy} className="confirm" onClick={confirm}>
                  {busy ? "Saving…" : mode === "delete" ? "Delete " + noun : status}
                </button>
              </div>
            </>
          )}
          {alert}
        </Panel>
      )}
    </>
  );
}
