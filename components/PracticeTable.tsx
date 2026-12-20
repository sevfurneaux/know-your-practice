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
  /** Shares pooled over recent months; null when there were no appointments. */
  sameDay: number | null;
  bookedAhead: number | null;
  gp: number | null;
  faceToFace: number | null;
  status: "complete" | "no-patient-count" | "no-appointment-data";
  /** Short reasons, e.g. "student list". Empty when comparable. */
  notComparable: string[];
}

type Key = "name" | "sameDay" | "bookedAhead" | "gp" | "faceToFace" | "rate" | "patients";

const integer = new Intl.NumberFormat("en-GB", { maximumFractionDigits: 0 });
const percent = new Intl.NumberFormat("en-GB", { style: "percent", maximumFractionDigits: 0 });

const SHARE_KEYS = ["sameDay", "bookedAhead", "gp", "faceToFace"] as const;

const COLUMNS: { key: Key; label: string; numeric: boolean }[] = [
  { key: "name", label: "Practice", numeric: false },
  { key: "sameDay", label: "On the day", numeric: true },
  { key: "bookedAhead", label: "Booked ahead", numeric: true },
  { key: "gp", label: "With a GP", numeric: true },
  { key: "faceToFace", label: "Face to face", numeric: true },
  { key: "rate", label: "Per 1,000 patients", numeric: true },
  { key: "patients", label: "Patients", numeric: true },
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

export function PracticeTable({
  rows,
  areaName,
  sharePeriod,
  ratePeriod,
}: {
  rows: PracticeRow[];
  areaName: string;
  /** e.g. "August to October 2026", for the share columns. */
  sharePeriod: string;
  /** e.g. "October 2026", for per 1,000 and patients. */
  ratePeriod: string;
}) {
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
        <table className="data-table practice-table">
          <caption className="visually-hidden">
            Practices in {areaName}. Shares of appointments are for {sharePeriod}; appointments per
            1,000 patients and patients are for {ratePeriod}. Select a column heading to sort.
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
                  {r.notComparable.length > 0 && (
                    <span className="chip chip--neutral">
                      Not comparable: {r.notComparable.join(", ")}
                    </span>
                  )}
                  {r.status !== "complete" && (
                    <span className="chip chip--warning">
                      {r.status === "no-patient-count" ? "No patient count" : "No appointment data"}
                    </span>
                  )}
                </th>
                {SHARE_KEYS.map((k) => (
                  <td key={k} className="right num">
                    {r[k] === null ? <Missing /> : percent.format(r[k])}
                  </td>
                ))}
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
                <td className="right num">
                  {r.patients === null ? <Missing /> : integer.format(r.patients)}
                </td>
              </tr>
            ))}
            {visible.length === 0 && (
              <tr>
                <td colSpan={COLUMNS.length}>No practices match “{query}”.</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
