"use client";

import { useId, useRef, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";

const pageSize = 6;

type ReportRow = { id: string; label: string; values: string[] };

export function ReportTable({
  label,
  firstColumn,
  columns,
  rows,
}: {
  label: string;
  firstColumn: string;
  columns: string[];
  rows: ReportRow[];
}) {
  const tableId = useId();
  const table = useRef<HTMLTableElement>(null);
  const [selected, setSelected] = useState(1);
  const pages = Math.max(1, Math.ceil(rows.length / pageSize));
  const page = Math.min(selected, pages);
  const start = (page - 1) * pageSize;
  const visible = rows.slice(start, start + pageSize);

  function changePage(next: number) {
    setSelected(next);
    // Stacked mobile rows can put the beginning of the next page above the viewport.
    const element = table.current;
    if (element && element.getBoundingClientRect().top < 0) {
      element.focus({ preventScroll: true });
      element.scrollIntoView({ block: "start" });
    }
  }

  return (
    <div className="report-data">
      <table ref={table} tabIndex={-1} id={tableId} aria-label={label}>
        <thead>
          <tr>
            <th scope="col">{firstColumn}</th>
            {columns.map((column) => (
              <th key={column} scope="col">
                {column}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {visible.map((row) => (
            <tr key={row.id}>
              <th scope="row">{row.label}</th>
              {columns.map((column, index) => (
                <td key={column}>
                  <span aria-hidden="true">{column}</span>
                  {row.values[index]}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      {pages > 1 && (
        <nav className="report-pager" aria-label={label + " pages"}>
          <button
            type="button"
            aria-controls={tableId}
            disabled={page === 1}
            onClick={() => changePage(page - 1)}
          >
            <ChevronLeft size={16} aria-hidden="true" />
            Previous
          </button>
          <span role="status" aria-atomic="true">
            Page {page} of {pages}
          </span>
          <button
            type="button"
            aria-controls={tableId}
            disabled={page === pages}
            onClick={() => changePage(page + 1)}
          >
            Next
            <ChevronRight size={16} aria-hidden="true" />
          </button>
        </nav>
      )}
    </div>
  );
}
