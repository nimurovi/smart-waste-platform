import Image from "next/image";
import { Check, MapPin, Paperclip } from "lucide-react";
import { price } from "../catalog/types";
import type { Estimate, Location, Material, Options } from "./types";

export function Choose({
  categories,
  items,
  change,
}: {
  categories: Options["categories"];
  items: Material[];
  change: (items: Material[]) => void;
}) {
  return (
    <>
      <p>Select one or more categories. You can include up to 50 in a pickup.</p>
      <div className="pickup-grid">
        {categories.map((c) => {
          const selected = items.some((i) => i.categoryId === c.id);
          return (
            <button
              key={c.id}
              type="button"
              aria-pressed={selected}
              disabled={c.pricePerKgMinor == null}
              className="pickup-choice"
              onClick={() =>
                change(
                  selected
                    ? items.filter((i) => i.categoryId !== c.id)
                    : [...items, { categoryId: c.id, estimatedKg: "", note: "" }],
                )
              }
            >
              {c.imageUrl && <Image src={c.imageUrl} alt="" width={320} height={145} unoptimized />}
              <span className="pickup-tick">{selected && <Check size={17} />}</span>
              <strong>{c.name}</strong>
              <span className="catalog-rate">
                {c.pricePerKgMinor == null
                  ? "Rate unavailable"
                  : price(c.pricePerKgMinor) + " / kg"}
              </span>
              <small>{c.acceptedExamples?.join(", ")}</small>
            </button>
          );
        })}
      </div>
      <strong aria-live="polite">{items.length} selected</strong>
    </>
  );
}

export function Weights({
  categories,
  items,
  update,
}: {
  categories: Options["categories"];
  items: Material[];
  update: (id: string, changes: Partial<Material>) => void;
}) {
  return (
    <>
      <p>
        Add an estimate for each category. You can attach up to 10 photos in total, one per
        category.
      </p>
      {items.map(({ categoryId: id, estimatedKg, note, file }) => {
        const category = categories.find((c) => c.id === id)!;
        return (
          <fieldset key={id} className="pickup-block">
            <legend>{category.name}</legend>
            <div className="pickup-fields">
              <label>
                Estimated weight (kg)
                <input
                  required
                  type="text"
                  inputMode="decimal"
                  pattern="[0-9]{1,5}([.][0-9]{1,3})?"
                  title="Enter up to 5 whole digits and 3 decimal places"
                  maxLength={9}
                  placeholder="e.g. 2.5"
                  value={estimatedKg}
                  onChange={(e) => update(id, { estimatedKg: e.target.value })}
                />
              </label>
              <label>
                Description (optional)
                <input
                  maxLength={600}
                  placeholder="What are you putting out?"
                  value={note}
                  onChange={(e) => update(id, { note: e.target.value })}
                />
              </label>
            </div>
            <div className="pickup-file">
              {file ? (
                <>
                  <Paperclip size={16} />
                  <span>{file.name}</span>
                  <button
                    type="button"
                    className="catalog-link"
                    onClick={() => update(id, { file: undefined })}
                  >
                    Remove photo
                  </button>
                </>
              ) : (
                <label>
                  Waste photo (optional)
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    onChange={(e) => update(id, { file: e.target.files?.[0] })}
                  />
                </label>
              )}
              <small>JPEG, PNG or WebP · 5 MiB maximum</small>
            </div>
          </fieldset>
        );
      })}
    </>
  );
}

export function Address({
  options,
  pickup,
  change,
}: {
  options: Options;
  pickup: Location;
  change: (p: Location) => void;
}) {
  const { areas, slots, today, hour } = options;
  return (
    <>
      <p>Choose a preferred time in Bangladesh. Your Operator will confirm the schedule later.</p>
      <label>
        Service area
        <select
          required
          value={pickup.areaId}
          onChange={(e) => change({ ...pickup, areaId: e.target.value })}
        >
          <option value="">Choose your area</option>
          {areas.map((a) => (
            <option key={a.id} value={a.id}>
              {a.name} · {a.cityOrDistrict}
            </option>
          ))}
        </select>
      </label>
      <label>
        Pickup address
        <textarea
          required
          rows={2}
          maxLength={400}
          placeholder="House, road and landmark"
          value={pickup.address}
          onChange={(e) => change({ ...pickup, address: e.target.value })}
        />
      </label>
      <div className="pickup-fields">
        <label>
          Preferred date
          <input
            type="date"
            required
            min={today}
            value={pickup.preferredDate}
            onChange={(e) =>
              change({ ...pickup, preferredDate: e.target.value, preferredSlot: "" })
            }
          />
        </label>
        <label>
          Preferred time slot
          <select
            required
            value={pickup.preferredSlot}
            onChange={(e) => change({ ...pickup, preferredSlot: e.target.value })}
          >
            <option value="">Choose a time</option>
            {slots.map((s) => (
              <option
                key={s.id}
                value={s.id}
                disabled={pickup.preferredDate === today && s.start <= hour}
              >
                {s.label}
              </option>
            ))}
          </select>
        </label>
      </div>
      {pickup.preferredDate === today && slots.every((s) => s.start <= hour) && (
        <p role="status">All of today’s slots have started. Choose a later date.</p>
      )}
      <label>
        Additional instructions (optional)
        <textarea
          maxLength={600}
          rows={2}
          placeholder="Access details or where to find the waste"
          value={pickup.instructions}
          onChange={(e) => change({ ...pickup, instructions: e.target.value })}
        />
      </label>
    </>
  );
}

export function Review({ estimate, items }: { estimate: Estimate; items: Material[] }) {
  const { pickup, customerSnapshot } = estimate;
  return (
    <>
      <div>
        {estimate.items.map((i) => {
          const file = items.find((m) => m.categoryId === i.categoryId)?.file;
          return (
            <div key={i.categoryId} className="pickup-line">
              <div>
                <strong>{i.categoryName}</strong>
                <p>
                  {i.estimatedGrams / 1000} kg × {price(i.savedUnitPriceMinor)} / kg
                </p>
                {i.note && <p>{i.note}</p>}
                {file && <small>Photo · {file.name}</small>}
              </div>
              <strong>{price(i.estimatedLineMinor)}</strong>
            </div>
          );
        })}
        <div className="pickup-total">
          Estimated collection fee <strong>{price(estimate.estimatedFeeMinor)}</strong>
        </div>
      </div>
      <p>The final fee depends on the actual weight at collection. No payment is due now.</p>
      <div className="pickup-block">
        <h3>
          <MapPin size={18} /> {pickup.areaName}, {pickup.cityOrDistrict}
        </h3>
        <p>{pickup.address}</p>
        <p>
          Preferred · {pickup.preferredDate} · {pickup.preferredSlotLabel}
        </p>
        {pickup.instructions && <p>{pickup.instructions}</p>}
        <p>
          {customerSnapshot.name} · {customerSnapshot.phone}
        </p>
      </div>
    </>
  );
}
