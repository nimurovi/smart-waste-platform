import { ReportTable } from "./report-table";
import { count, kg, type Group, type Center } from "./types";
export function Locations({ areas, centers }: { areas: Group[]; centers: Center[] }) {
  return (
    <section className="report-grid locations" aria-label="Location reports">
      <article className="panel">
        <h2>Service areas</h2>
        <p>Collected pickups and actual weight · All time</p>
        {areas.length ? (
          <ReportTable
            label="Collected waste by area"
            firstColumn="Area"
            columns={["Pickups", "Weight"]}
            rows={areas.map((area) => ({
              id: area._id ?? "unassigned",
              label: area.name || "Unspecified area",
              values: [count(area.count), kg(area.grams)],
            }))}
          />
        ) : (
          <p className="report-empty">No collected pickups yet.</p>
        )}
      </article>
      <article className="panel">
        <h2>Recycling centers</h2>
        <p>Each pickup counts once per center · All time</p>
        {centers.length ? (
          <ReportTable
            label="Center results"
            firstColumn="Center"
            columns={["Pickups", "Recyclable", "Non-recyclable"]}
            rows={centers.map((center) => ({
              id: center._id ?? "unassigned",
              label: center._id ? center.name || "Unnamed center" : "No center selected",
              values: [
                count(center.count),
                kg(center.recyclableGrams),
                kg(center.nonRecyclableGrams),
              ],
            }))}
          />
        ) : (
          <p className="report-empty">No processed materials yet.</p>
        )}
      </article>
    </section>
  );
}
