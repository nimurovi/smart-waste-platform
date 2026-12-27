"use client";
import { useState } from "react";
import {
  BarChart,
  Bar,
  CartesianGrid,
  PieChart,
  Pie,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { price } from "../catalog/types";
import {
  kg,
  count,
  titles,
  type CollectionMonth,
  type Month,
  type Revenue,
  type Group,
} from "./types";

const months = "Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec".split(" ");
const colors = [
  "#11795a",
  "#d19733",
  "#4880b5",
  "#8262ad",
  "#9abb46",
  "#de7457",
  "#358692",
  "#b75e82",
  "#748779",
];
const compact = new Intl.NumberFormat("en", { notation: "compact", maximumFractionDigits: 2 });
const graphTick = { fontSize: 11, fill: "#52695e" };
const tooltip = { borderRadius: 12, borderColor: "#d6dfd9", fontSize: 13 };
const number = (value: number) => value.toLocaleString("en-BD", { maximumFractionDigits: 3 });
type TrendRow = {
  label: string;
  submitted: number;
  pickups: number;
  weight: number;
  revenue: number;
};
type Series = {
  field: keyof Omit<TrendRow, "label">;
  name: string;
  color: string;
  unit: "kg" | "BDT" | "count";
};
const scale = (value: number, unit: Series["unit"]) =>
  unit === "kg"
    ? number(value) + " kg"
    : unit === "BDT"
      ? price(Math.round(value * 100))
      : count(value);
function Trend({ title, rows, series }: { title: string; rows: TrendRow[]; series: Series[] }) {
  const active = series.some((s) => rows.some((r) => r[s.field] > 0));
  return (
    <article className="panel trend">
      <h3>{title}</h3>
      <div className="report-key">
        {series.map((s) => (
          <span key={s.field}>
            <i style={{ background: s.color }} />
            {s.name}{" "}
            <b>
              {scale(
                rows.reduce((n, r) => n + r[s.field], 0),
                s.unit,
              )}
            </b>
          </span>
        ))}
      </div>
      {active ? (
        <div className="trend-plot">
          <ResponsiveContainer width="100%" height="100%" minWidth={0}>
            <BarChart
              data={rows}
              margin={{ top: 8, right: 3, bottom: 0, left: 0 }}
              barGap={2}
              barCategoryGap="20%"
            >
              <CartesianGrid vertical={false} stroke="#dee7e1" strokeDasharray="4 4" />
              <XAxis
                dataKey="label"
                tick={graphTick}
                axisLine={false}
                tickLine={false}
                minTickGap={7}
              />
              <YAxis
                tick={graphTick}
                axisLine={false}
                tickLine={false}
                allowDecimals={series[0].unit !== "count"}
                width={48}
                tickFormatter={(v) => compact.format(v)}
              />
              <Tooltip
                contentStyle={tooltip}
                cursor={{ fill: "#f0f6f0" }}
                formatter={(value) => scale(Number(value), series[0].unit)}
              />
              {series.map((s) => (
                <Bar
                  key={s.field}
                  dataKey={s.field}
                  name={s.name}
                  fill={s.color}
                  radius={[5, 5, 0, 0]}
                  maxBarSize={26}
                  isAnimationActive={false}
                />
              ))}
            </BarChart>
          </ResponsiveContainer>
        </div>
      ) : (
        <p className="report-empty">No records for this year.</p>
      )}
    </article>
  );
}
export function Monthly({
  collections,
  submissions = [],
  revenue = [],
  admin,
}: {
  collections: CollectionMonth[];
  submissions?: Month[];
  revenue?: Revenue[];
  admin: boolean;
}) {
  const years = Array.from(
    new Set([...collections, ...submissions, ...revenue].map((r) => r._id.slice(0, 4))),
  )
    .sort()
    .reverse();
  const [selected, setSelected] = useState("");
  const year = years.includes(selected) ? selected : years[0];
  if (!year)
    return (
      <section className="panel">
        <h2>Monthly activity</h2>
        <p className="report-empty">
          {admin
            ? "Charts will appear after the first request."
            : "Monthly totals will appear after your first collection."}
        </p>
      </section>
    );
  const rows = months.map((label, i) => {
    const key = year + "-" + String(i + 1).padStart(2, "0");
    const picked = collections.find((r) => r._id === key);
    return {
      label,
      submitted: submissions.find((r) => r._id === key)?.count ?? 0,
      pickups: picked?.count ?? 0,
      weight: (picked?.grams ?? 0) / 1000,
      revenue: (revenue.find((r) => r._id === key)?.minor ?? 0) / 100,
    };
  });
  const pickup: Series = { field: "pickups", name: "Collected", color: "#10775b", unit: "count" };
  return (
    <section className="report-months">
      <div className="report-heading">
        <h2>Monthly activity</h2>
        <label>
          Dhaka time{" "}
          <select
            value={year}
            aria-label="Reporting year"
            onChange={(e) => setSelected(e.target.value)}
          >
            {years.map((yr) => (
              <option key={yr}>{yr}</option>
            ))}
          </select>
        </label>
      </div>
      <div className="report-grid">
        <Trend
          title={admin ? "Requests and collections" : "Collections"}
          rows={rows}
          series={
            admin
              ? [{ field: "submitted", name: "Requested", unit: "count", color: "#7699ca" }, pickup]
              : [pickup]
          }
        />
        <Trend
          title={admin ? "Monthly revenue" : "Collected weight"}
          rows={rows}
          series={
            admin
              ? [{ field: "revenue", name: "Verified · Sandbox", unit: "BDT", color: "#10775b" }]
              : [{ field: "weight", name: "Total", unit: "kg", color: "#4979aa" }]
          }
        />
      </div>
      <details className="report-table">
        <summary>View monthly figures for {year}</summary>
        <div className="report-scroll" role="region" aria-label="Monthly data" tabIndex={0}>
          <table>
            <thead>
              <tr>
                <th scope="col">Month</th>
                {admin && <th scope="col">Submitted</th>}
                <th scope="col">Collected</th>
                <th scope="col">Weight</th>
                {admin && <th scope="col">Revenue</th>}
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.label}>
                  <th scope="row">{r.label}</th>
                  {admin && <td>{count(r.submitted)}</td>}
                  <td>{count(r.pickups)}</td>
                  <td>{scale(r.weight, "kg")}</td>
                  {admin && <td>{scale(r.revenue, "BDT")}</td>}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </section>
  );
}
type Segment = { label: string; value: number; fill: string };
function Ring({
  title,
  note,
  items,
  weight = false,
}: {
  title: string;
  note: string;
  items: Segment[];
  weight?: boolean;
}) {
  const total = items.reduce((n, i) => n + i.value, 0);
  const display = weight ? kg : count;
  return (
    <article className="panel report-ring">
      <h3>{title}</h3>
      <p>{note}</p>
      {total > 0 ? (
        <div className="ring-body">
          <div className="ring-plot">
            <ResponsiveContainer width="100%" height="100%" minWidth={0}>
              <PieChart>
                <Pie
                  nameKey="label"
                  dataKey="value"
                  data={items.filter((i) => i.value > 0)}
                  startAngle={90}
                  endAngle={-270}
                  outerRadius="96%"
                  innerRadius="74%"
                  isAnimationActive={false}
                  stroke="#fff"
                  strokeWidth={2}
                />
                <Tooltip contentStyle={tooltip} formatter={(v) => display(Number(v))} />
              </PieChart>
            </ResponsiveContainer>
            <div className="ring-total">
              <b>{display(total)}</b>
              <span>Total</span>
            </div>
          </div>
          <ul aria-label={title}>
            {items.map((item, i) => (
              <li key={i}>
                <i style={{ background: item.fill }} />
                <span>{item.label}</span>
                <b>{display(item.value)}</b>
              </li>
            ))}
          </ul>
        </div>
      ) : (
        <p className="report-empty">{weight ? "No weight recorded yet." : "No requests yet."}</p>
      )}
    </article>
  );
}
export function Distribution({
  counts,
  categories,
  processed,
}: {
  counts: Record<string, number>;
  categories?: Group[];
  processed?: { recyclable: number; other: number };
}) {
  const statuses = Object.entries(titles)
    .map(([key, label], i) => ({ label, value: counts[key] ?? 0, fill: colors[i] }))
    .filter((i) => i.value > 0);
  return (
    <section className="report-distribution" aria-label="All-time breakdown">
      <Ring title="Request status" note="All requests by current status" items={statuses} />
      {categories && (
        <Ring
          title="Waste categories"
          note="Actual collected weight · All time"
          weight
          items={categories.map((c, i) => ({
            label: c.name || "Unspecified material",
            value: c.grams,
            fill: colors[i % colors.length],
          }))}
        />
      )}
      {processed && (
        <Ring
          title="Recycling results"
          note="Processed materials only · All time"
          weight
          items={[
            { label: "Recyclable", value: processed.recyclable, fill: colors[0] },
            { label: "Non-recyclable", value: processed.other, fill: colors[1] },
          ]}
        />
      )}
    </section>
  );
}
