import { count, kg, type Group, type Center } from "./types";
export function Locations({ areas, centers }: { areas: Group[]; centers: Center[] }) {
  return (
    <section className="report-grid locations" aria-label="Location reports">
      <article className="panel">
        <h2>Service areas</h2>
        <p>Collected pickups and actual weight · All time</p>
        {areas.length ? (
          <div
            className="report-scroll"
            role="region"
            aria-label="Collected waste by area"
            tabIndex={0}
          >
            <table>
              <thead>
                <tr>
                  <th scope="col">Area</th>
                  <th scope="col">Pickups</th>
                  <th scope="col">Weight</th>
                </tr>
              </thead>
              <tbody>
                {areas.map((a) => (
                  <tr key={a._id ?? "unassigned"}>
                    <th scope="row">{a.name || "Unspecified area"}</th>
                    <td>{count(a.count)}</td>
                    <td>{kg(a.grams)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="report-empty">No collected pickups yet.</p>
        )}
      </article>
      <article className="panel">
        <h2>Recycling centers</h2>
        <p>Each pickup counts once per center · All time</p>
        {centers.length ? (
          <div className="report-scroll" role="region" aria-label="Center results" tabIndex={0}>
            <table className="report-centers">
              <thead>
                <tr>
                  <th scope="col">Center</th>
                  <th scope="col">Pickups</th>
                  <th scope="col">Recyclable</th>
                  <th scope="col">Non-recyclable</th>
                </tr>
              </thead>
              <tbody>
                {centers.map((c) => (
                  <tr key={c._id ?? "unassigned"}>
                    <th scope="row">{c._id ? c.name || "Unnamed center" : "No center selected"}</th>
                    <td>
                      <span aria-hidden="true">Pickups</span>
                      {count(c.count)}
                    </td>
                    <td>
                      <span aria-hidden="true">Recyclable</span>
                      {kg(c.recyclableGrams)}
                    </td>
                    <td>
                      <span aria-hidden="true">Non-recyclable</span>
                      {kg(c.nonRecyclableGrams)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="report-empty">No processed materials yet.</p>
        )}
      </article>
    </section>
  );
}
