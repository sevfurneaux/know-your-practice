/**
 * "Find a practice that suits you": practices matched to what a patient
 * wants, never ranked overall. Shares are pooled over the last three months,
 * so one unusual month doesn't put a practice on a list.
 */
import { addBreakdown, emptyBreakdown, quantile } from "@/pipeline/metrics";
import { shareOf, type ShareMeasure } from "./describe";
import { SAME_DAY_NOTE } from "./labels";
import type { AppointmentBreakdown, PracticeMetrics } from "./schemas";

/** How many recent months the lists and table shares are pooled over. */
export const POOLED_MONTHS = 3;
/** How many practices each list shows. */
export const LIST_LENGTH = 5;

export interface Preference {
  slug: string;
  measure: ShareMeasure;
  /** The list and page title, such as "Same-day appointments". */
  title: string;
  /** A short link label, such as "Same-day". */
  short: string;
  /** Completes "…appointments at X were …", such as "same-day". */
  were: string;
  what: string;
  /** What the measure means for a patient, and its limits. */
  explain: string;
}

export const PREFERENCES: Preference[] = [
  {
    slug: "same-day",
    measure: "sameDay",
    title: "Same-day appointments",
    short: "Same-day",
    were: "same-day",
    what: "that were same-day",
    explain: `Practices with a high share give many same-day appointments. If you need to be seen, contacting them early in the day may matter more than booking ahead. ${SAME_DAY_NOTE}`,
  },
  {
    slug: "booked-ahead",
    measure: "bookedAhead",
    title: "Appointments booked ahead",
    short: "Booked ahead",
    were: "booked a week or more ahead",
    what: "booked a week or more ahead",
    explain:
      "Practices with a high share book more appointments in advance, such as reviews, follow-ups and planned care. They may suit people who like to plan, and it may be harder to get a same-day appointment.",
  },
  {
    slug: "with-a-gp",
    measure: "gp",
    title: "Appointments with a GP",
    short: "With a GP",
    were: "with a GP",
    what: "with a GP",
    explain:
      "Practices with a high share give more of their appointments with a GP. Elsewhere, more are with nurses, pharmacists and other professionals, who are often the right person for the problem.",
  },
  {
    slug: "face-to-face",
    measure: "faceToFace",
    title: "Face-to-face appointments",
    short: "Face to face",
    were: "face to face",
    what: "face to face",
    explain:
      "Practices with a high share see more patients in person. Elsewhere, more appointments are by phone, video or online.",
  },
];

export function getPreference(slug: string): Preference | undefined {
  return PREFERENCES.find((p) => p.slug === slug);
}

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
  postcode: string | null;
  share: number;
  /** 1 for the highest share in the area. */
  rank: number;
}

export interface PreferenceList extends Preference {
  practices: ListEntry[];
}

export interface PreferenceRanking extends Preference {
  practices: ListEntry[];
  /** Lower and upper quartiles of the shares, the middle half of practices. */
  middle: { low: number; high: number } | null;
}

function eligiblePractices(timeline: MonthData[], areaSlug: string) {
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
  return eligible;
}

/**
 * Every qualifying practice in an area for one preference, highest share
 * first. Only practices that are comparable in the latest month and have
 * appointments in every pooled month qualify. Ties are broken by name.
 */
export function preferenceRanking(
  timeline: MonthData[],
  areaSlug: string,
  preference: Preference,
): PreferenceRanking {
  const practices = eligiblePractices(timeline, areaSlug)
    .map(({ practice, pooled }) => ({
      odsCode: practice.odsCode,
      name: practice.name,
      postcode: practice.postcode,
      share: shareOf(pooled, preference.measure) ?? 0,
      rank: 0,
    }))
    .sort((a, b) => b.share - a.share || a.name.localeCompare(b.name, "en-GB"))
    .map((entry, i) => ({ ...entry, rank: i + 1 }));
  const sorted = practices.map((p) => p.share).sort((a, b) => a - b);
  return {
    ...preference,
    practices,
    middle:
      sorted.length >= 4 ? { low: quantile(sorted, 0.25), high: quantile(sorted, 0.75) } : null,
  };
}

/** The top practices in an area for each preference. */
export function preferenceLists(
  timeline: MonthData[],
  areaSlug: string,
  length = LIST_LENGTH,
): (PreferenceList & { total: number })[] {
  return PREFERENCES.map((pref) => {
    const ranking = preferenceRanking(timeline, areaSlug, pref);
    return {
      ...pref,
      practices: ranking.practices.slice(0, length),
      total: ranking.practices.length,
    };
  });
}
