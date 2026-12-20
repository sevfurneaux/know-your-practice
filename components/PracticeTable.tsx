"use client";

import Link from "next/link";
import { useMemo, useState } from "react";

export interface PracticeRow {
  odsCode: string;
  name: string;
  postcode: string | null;
  patients: number | null;
  appointments: number;
  rate: number | null;
  status: "complete" | "no-patient-count" | "no-appointment-data";
  /** Short reasons, e.g. "student list". Empty when comparable. */
  notComparable: string[];
}

type Key = "name" | "patients" | "appointments" | "rate";

const integer = new Intl.NumberFormat("en-GB", { maximumFractionDigits: 0 });

const COLUMNS: { key: Key; label: string; numeric: boolean }[] = [
  { key: "name", label: "Practice", numeric: false },
  { key: "patients", label: "Registered patients", numeric: true },
  { key: "appointments", label: "Appointments", numeric: true },
  { key: "rate", label: "Per 1,000 patients", numeric: true },
];

function Missing() {
  return (
    <>
      <span aria-hidden="true">—</span>
      <span className="visually-hidden">Not available</span>
    </>
  );
}

function compare(a: PracticeRow, b: PracticeRow, key: Key): number {
  if (key === "name") return a.name.localeCompare(b.name, "en-GB");
  const av = a[key];
  const bv = b[key];
  // Missing values always sort last, whichever the direction.
  if (av === null && bv === null) return 0;
  if (av === null) return Infinity;
  if (bv === null) return -Infinity;
  return av - bv;
}

export function PracticeTable({ rows, areaName }: { rows: PracticeRow[]; areaName: string }) {
  const [sort, setSort] = useState<{ key: Key; direction: "ascending" | "descending" }>({
    key: "name",
    direction: "ascending",
  });
  const [query, setQuery] = useState("");

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    const filtered = q
      ? rows.filter(
          (r) =>
            r.name.toLowerCase().includes(q) ||
            r.odsCode.toLowerCase().includes(q) ||
            (r.postcode ?? "").toLowerCase().includes(q),
        )
      : rows;
    return [...filtered].sort((a, b) => {
      const result = compare(a, b, sort.key);
      if (!Number.isFinite(result)) return result > 0 ? 1 : -1;
      return sort.direction === "ascending" ? result : -result;
    });
  }, [rows, sort, query]);

  function toggle(key: Key) {
    setSort((current) =>
      current.key === key
        ? { key, direction: current.direction === "ascending" ? "descending" : "ascending" }
        : { key, direction: key === "name" ? "ascending" : "descending" },
    );
  }

  return (
    <div className="stack">
      <div className="field">
        <label htmlFor="practice-search">Find a practice</label>
        <input
          id="practice-search"
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Name, ODS code or postcode"
          autoComplete="off"
        />
      </div>
      <p className="small muted" aria-live="polite">
        Showing {visible.length} of {rows.length} practices.
      </p>
      <div className="table-wrap">
        <table className="data-table">
          <caption className="visually-hidden">
            Practices in {areaName}. Select a column heading to sort.
          </caption>
          <thead>
            <tr>
              {COLUMNS.map((c) => (
                <th
                  key={c.key}
                  scope="col"
                  className={c.numeric ? "right" : undefined}
                  aria-sort={sort.key === c.key ? sort.direction : "none"}
                >
                  <button type="button" className="sort-button" onClick={() => toggle(c.key)}>
                    {c.label}
                    <span aria-hidden="true">
                      {sort.key === c.key ? (sort.direction === "ascending" ? "▲" : "▼") : "↕"}
                    </span>
                  </button>
                </th>
              ))}
              <th scope="col">Data</th>
            </tr>
          </thead>
          <tbody>
            {visible.map((r) => (
              <tr key={r.odsCode}>
                <th scope="row">
                  <Link href={`/practice/${r.odsCode}`}>{r.name}</Link>
                  <div className="small muted num">
                    {r.odsCode}
                    {r.postcode ? ` · ${r.postcode}` : ""}
                  </div>
                </th>
                <td className="right num">
                  {r.patients === null ? <Missing /> : integer.format(r.patients)}
                </td>
                <td className="right num">
                  {r.status === "no-appointment-data" ? (
                    <Missing />
                  ) : (
                    integer.format(r.appointments)
                  )}
                </td>
                <td className="right num">
                  {r.rate === null ? (
                    <Missing />
                  ) : (
                    <>
                      {integer.format(r.rate)}
                      {r.notComparable.length > 0 && (
                        <span aria-hidden="true" className="muted">
                          *
                        </span>
                      )}
                    </>
                  )}
                </td>
                <td>
                  {r.notComparable.length > 0 ? (
                    <span className="chip chip--neutral">
                      Not comparable: {r.notComparable.join(", ")}
                    </span>
                  ) : r.status === "complete" ? (
                    <span className="chip chip--ok">Complete</span>
                  ) : (
                    <span className="chip chip--warning">
                      {r.status === "no-patient-count" ? "No patient count" : "No appointment data"}
                    </span>
                  )}
                </td>
              </tr>
            ))}
            {visible.length === 0 && (
              <tr>
                <td colSpan={5}>No practices match “{query}”.</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
