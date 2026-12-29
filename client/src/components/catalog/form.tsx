"use client";

import { Activity } from "../feedback/activity";

import Image from "next/image";
import { useEffect, useState, type FormEvent } from "react";
import { ImagePlus } from "lucide-react";
import { catalogs, type Entry, type Kind } from "./types";

type Props = {
  kind: Kind;
  item?: Entry;
  busy: boolean;
  submit: (values: object) => void;
};

function Photo({ src, busy }: { src?: string; busy: boolean }) {
  const [preview, setPreview] = useState("");
  const [error, setError] = useState("");
  useEffect(
    () => () => {
      if (preview) URL.revokeObjectURL(preview);
    },
    [preview],
  );
  return (
    <div className="catalog-photo">
      {preview || src ? (
        <Image src={preview || src!} alt="Category preview" unoptimized width={78} height={78} />
      ) : (
        <ImagePlus size={32} />
      )}
      <label>
        {src ? "Replace image (optional)" : "Category image"}
        <input
          type="file"
          name="image"
          disabled={busy}
          required={!src}
          accept="image/jpeg,image/png,image/webp"
          onChange={(event) => {
            const input = event.currentTarget;
            const file = input.files?.[0];
            setError("");
            setPreview("");
            if (!file) return;
            if (
              !file.size ||
              file.size > 5242880 ||
              !["image/jpeg", "image/png", "image/webp"].includes(file.type)
            ) {
              input.value = "";
              setError("Choose a JPEG, PNG or WebP up to 5 MiB.");
              return;
            }
            setPreview(URL.createObjectURL(file));
          }}
        />
        <span className="explain">{error || "JPEG, PNG or WebP up to 5 MiB"}</span>
      </label>
    </div>
  );
}

export function CatalogForm({ kind, item, busy, submit }: Props) {
  const [error, setError] = useState("");
  const [hasImage, setHasImage] = useState(false);
  const category = kind === "categories";
  const required = kind !== "centers";
  const noun = catalogs[kind].singular;
  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const values = new FormData(event.currentTarget);
    const read = (name: string) => String(values.get(name) ?? "").trim();
    const name = read("name"),
      description = read("description"),
      cityOrDistrict = read("cityOrDistrict");
    const active = read("active") === "true";
    if (!name || (required && !description) || (kind === "areas" && !cityOrDistrict)) {
      setError("Complete the required fields. Blank spaces are not valid.");
      return;
    }
    setError("");
    if (category) {
      const amount = read("pricePerKg");
      if (!/^\d{1,8}(?:\.\d{1,2})?$/.test(amount) || Number(amount) <= 0) {
        setError(
          "Enter a price of at least ৳0.01 with up to eight whole digits and two decimal places.",
        );
        return;
      }
      const list = read("acceptedExamples")
        .split(/[,\n]/)
        .map((v) => v.trim())
        .filter(Boolean);
      if (
        !list.length ||
        list.length > 20 ||
        list.some((s) => s.length > 80) ||
        new Set(list.map((s) => s.toLowerCase())).size !== list.length
      ) {
        setError("Enter 1 to 20 different examples, up to 80 characters each.");
        return;
      }
      const file = values.get("image");
      if (!(file instanceof File) || !file.size) {
        if (!item) {
          setError("Choose an image.");
          return;
        }
        values.delete("image");
      }
      values.set("pricePerKg", amount);
      if (item) values.set("revision", String(item.revision));
      setHasImage(values.has("image"));
      submit(values);
    } else {
      submit({
        name,
        active,
        ...(description ? { description } : {}),
        ...(cityOrDistrict ? { cityOrDistrict } : {}),
        ...(item ? { revision: item.revision } : {}),
      });
    }
  }
  return (
    <form method="post" className="form-stack catalog-form" onSubmit={save}>
      <label>
        {noun[0].toUpperCase() + noun.slice(1)} name
        <span className="field">
          <input name="name" required maxLength={100} defaultValue={item?.name} />
        </span>
      </label>
      {!category && (
        <label>
          City or district{!required ? " (optional)" : ""}
          <span className="field">
            <input
              name="cityOrDistrict"
              required={required}
              maxLength={100}
              defaultValue={item?.cityOrDistrict}
            />
          </span>
        </label>
      )}
      <label>
        Description{!required ? " (optional)" : ""}
        <textarea
          name="description"
          maxLength={600}
          rows={2}
          required={required}
          defaultValue={item?.description}
        />
      </label>
      {category && (
        <>
          <label>
            Accepted waste examples
            <textarea
              name="acceptedExamples"
              maxLength={1638}
              rows={2}
              placeholder="Separate examples with commas"
              required
              defaultValue={item?.acceptedExamples?.join(", ")}
            />
          </label>
          <Photo src={item?.imageUrl} busy={busy} />
        </>
      )}
      <div className="catalog-pair">
        {category && (
          <label>
            Price per kg (BDT)
            <span className="field">
              <input
                name="pricePerKg"
                required
                inputMode="decimal"
                placeholder="0.01"
                defaultValue={
                  item?.pricePerKgMinor !== undefined ? (item.pricePerKgMinor / 100).toFixed(2) : ""
                }
              />
            </span>
          </label>
        )}
        <label>
          Status
          <select name="active" defaultValue={String(item?.active ?? true)}>
            <option value="true">Active</option>
            <option value="false">Inactive</option>
          </select>
        </label>
      </div>
      {error && (
        <div role="alert" className="notice bad">
          {error}
        </div>
      )}
      <button className="btn primary" disabled={busy}>
        {busy ? (
          <Activity label={category && hasImage ? "Uploading image…" : "Saving…"} />
        ) : item ? "Save changes" : "Create " + noun}
      </button>
    </form>
  );
}
