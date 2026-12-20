/**
 * The questions practice pages answer for patients: what to expect, which
 * practices are nearby, and what's changed in a year. Pure functions over
 * loaded data, so they can be tested directly.
 */
import { practiceShareRange, shareOf, type ShareMeasure } from "./describe";
import type { PracticeMonth } from "./load";
import type { PracticeMetrics } from "./schemas";

export type Position = "high" | "low" | "typical";

/** Where a practice sits among comparable practices in its area, or null if it can't be said. */
export function measurePosition(
  practice: PracticeMetrics,
  areaPractices: PracticeMetrics[],
  measure: ShareMeasure,
): Position | null {
  if (practice.notComparable.length > 0) return null;
  const value = shareOf(practice, measure);
  const range = practiceShareRange(areaPractices, measure);
  if (value === null || !range) return null;
  if (value > range.upperQuartile) return "high";
  if (value < range.lowerQuartile) return "low";
  return "typical";
}

/** Short, because the section around it already names the area. */
export function positionLabel(position: Position): string {
  return {
    high: "Higher than at 3 in 4 practices in the area",
    low: "Lower than at 3 in 4 practices in the area",
    typical: "Typical for the area",
  }[position];
}

/** A postcode's outward part, such as "LS6" from "LS6 2AF". */
export function postcodeDistrict(postcode: string | null): string | null {
  return postcode ? postcode.trim().split(/\s+/)[0].toUpperCase() : null;
}

export interface Nearby {
  /** How "nearby" was decided, for the page to say. */
  basis: "district" | "pcn";
  label: string;
  practices: PracticeMetrics[];
}

/**
 * Practices near this one in the same month: those in the same postcode
 * district, or, if there are fewer than two others there, those in the same
 * primary care network. Null when neither gives anyone to compare with.
 * Includes the practice itself, sorted by name.
 */
export function nearbyPractices(
  practice: PracticeMetrics,
  month: PracticeMetrics[],
): Nearby | null {
  const byName = (a: PracticeMetrics, b: PracticeMetrics) => a.name.localeCompare(b.name, "en-GB");
  const district = postcodeDistrict(practice.postcode);
  if (district) {
    const same = month.filter((p) => postcodeDistrict(p.postcode) === district);
    if (same.length >= 3)
      return { basis: "district", label: district, practices: same.sort(byName) };
  }
  const pcn = practice.pcnCode;
  if (pcn && !/unallocated/i.test(practice.pcnName ?? "")) {
    const same = month.filter((p) => p.pcnCode === pcn);
    if (same.length >= 2) {
      return { basis: "pcn", label: practice.pcnName ?? pcn, practices: same.sort(byName) };
    }
  }
  return null;
}

/** "2026-10" → "2025-10". */
export function yearBefore(period: string): string {
  const [y, m] = period.split("-");
  return `${Number(y) - 1}-${m}`;
}

export interface YearChange {
  from: string;
  to: string;
  before: PracticeMetrics;
  now: PracticeMetrics;
  /** Relative change in appointments per 1,000 patients, or null if either is missing. */
  rateChange: number | null;
  /** Relative change in registered patients, or null if either is missing. */
  listChange: number | null;
}

/** The latest month against the same month a year earlier, so seasons don't distort it. */
export function yearChange(history: PracticeMonth[], latestPeriod: string): YearChange | null {
  const now = history.find((h) => h.period === latestPeriod)?.practice;
  const from = yearBefore(latestPeriod);
  const before = history.find((h) => h.period === from)?.practice;
  if (!now || !before) return null;
  const rel = (a: number | null, b: number | null) =>
    a !== null && b !== null && a > 0 ? b / a - 1 : null;
  return {
    from,
    to: latestPeriod,
    before,
    now,
    rateChange: rel(before.appointmentsPer1000, now.appointmentsPer1000),
    listChange: rel(before.registeredPatients, now.registeredPatients),
  };
}

/** Changes smaller than this, either way, are described as "about the same". */
export const STEADY = 0.05;

export function describeRateChange(change: YearChange): string {
  const r = change.rateChange;
  if (r === null)
    return "Appointments per patient can't be compared, because a patient count is missing.";
  if (Math.abs(r) < STEADY)
    return "About the same number of appointments per patient as a year earlier.";
  const pct = `${Math.round(Math.abs(r) * 100)}%`;
  return r > 0
    ? `${pct} more appointments per patient than a year earlier.`
    : `${pct} fewer appointments per patient than a year earlier.`;
}
