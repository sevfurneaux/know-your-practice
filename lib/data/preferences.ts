/**
 * "Find a practice that suits you": practices matched to what a patient
 * wants, never ranked overall. Shares are pooled over the last three months,
 * so one unusual month doesn't put a practice on a list.
 */
import { addBreakdown, emptyBreakdown } from "@/pipeline/metrics";
import { shareOf, type ShareMeasure } from "./describe";
import type { AppointmentBreakdown, PracticeMetrics } from "./schemas";

/** How many recent months the lists and table shares are pooled over. */
export const POOLED_MONTHS = 3;
/** How many practices each list shows. */
export const LIST_LENGTH = 5;

export const PREFERENCES: { measure: ShareMeasure; want: string; what: string }[] = [
  { measure: "sameDay", want: "To be seen on the day", what: "on the day they were booked" },
  { measure: "bookedAhead", want: "To plan ahead", what: "booked a week or more ahead" },
  { measure: "gp", want: "To see a GP", what: "with a GP" },
  { measure: "faceToFace", want: "To be seen in person", what: "face to face" },
];

/** The part of a loaded month these lists need. */
interface MonthData {
  period: string;
  practices: PracticeMetrics[];
}

export interface Pooled {
  breakdown: AppointmentBreakdown;
  /** How many of the pooled months the practice appears in with appointments. */
  months: number;
}

/** One practice's appointments added up over the given months, or null if it has none. */
export function pooledBreakdown(months: MonthData[], odsCode: string): Pooled | null {
  const total = emptyBreakdown();
  let count = 0;
  for (const m of months) {
    const p = m.practices.find((x) => x.odsCode === odsCode);
    if (p && p.appointments > 0) {
      addBreakdown(total, p);
      count += 1;
    }
  }
  return count > 0 ? { breakdown: total, months: count } : null;
}

export interface ListEntry {
  odsCode: string;
  name: string;
  share: number;
}

export interface PreferenceList {
  measure: ShareMeasure;
  want: string;
  what: string;
  practices: ListEntry[];
}

/**
 * The top practices in an area for each preference. Only practices that are
 * comparable in the latest month and have appointments in every pooled month
 * qualify. Ties are broken by name so the lists are stable.
 */
export function preferenceLists(
  timeline: MonthData[],
  areaSlug: string,
  length = LIST_LENGTH,
): PreferenceList[] {
  const recent = timeline.slice(-POOLED_MONTHS);
  const latest = recent[recent.length - 1];
  const eligible: { practice: PracticeMetrics; pooled: AppointmentBreakdown }[] = [];
  for (const p of latest.practices) {
    if (p.area !== areaSlug || p.notComparable.length > 0) continue;
    const pooled = pooledBreakdown(recent, p.odsCode);
    if (pooled && pooled.months === recent.length) {
      eligible.push({ practice: p, pooled: pooled.breakdown });
    }
  }
  return PREFERENCES.map((pref) => ({
    ...pref,
    practices: eligible
      .map(({ practice, pooled }) => ({
        odsCode: practice.odsCode,
        name: practice.name,
        share: shareOf(pooled, pref.measure) ?? 0,
      }))
      .sort((a, b) => b.share - a.share || a.name.localeCompare(b.name, "en-GB"))
      .slice(0, length),
  }));
}
