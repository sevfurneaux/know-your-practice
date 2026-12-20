/**
 * "What it might mean for you": plain-English readings of a practice's
 * figures. A reading appears only when a practice sits outside the middle
 * half of comparable practices in its own area, so it's always relative to
 * neighbours under the same definitions. Readings describe how a practice
 * seems to work, never whether it's good.
 */
import { formatPercent } from "@/lib/format";
import { practiceShareRange, shareOf, type ShareMeasure } from "./describe";
import type { PracticeMetrics } from "./schemas";

export interface Reading {
  measure: ShareMeasure;
  /** What the data shows. */
  fact: string;
  /** Our interpretation, labelled as such on the page. Null when the fact speaks for itself. */
  meaning: string | null;
}

type Side = "high" | "low";

const RULES: Partial<
  Record<ShareMeasure, Partial<Record<Side, (pct: string, area: string) => Reading>>>
> = {
  sameDay: {
    high: (pct, area) => ({
      measure: "sameDay",
      fact: `${pct} of appointments here were same-day, booked and held on the same day. That's more than at three in four ${area} practices.`,
      meaning:
        "The practice seems to offer many same-day appointments. If you need to be seen, getting in touch early in the day may matter more here than booking ahead.",
    }),
    low: (pct, area) => ({
      measure: "sameDay",
      fact: `${pct} of appointments here were same-day, booked and held on the same day. That's fewer than at three in four ${area} practices.`,
      meaning:
        "Routine appointments may need booking ahead. It's worth asking how the practice handles problems that can't wait.",
    }),
  },
  bookedAhead: {
    high: (pct, area) => ({
      measure: "bookedAhead",
      fact: `${pct} of appointments here were booked a week or more ahead. That's more than at three in four ${area} practices.`,
      meaning:
        "The practice seems to plan more appointments in advance, such as reviews and follow-ups. Booking routine care early may help.",
    }),
  },
  gp: {
    high: (pct, area) => ({
      measure: "gp",
      fact: `${pct} of appointments here were with a GP. That's more than at three in four ${area} practices.`,
      meaning:
        "GPs see more of the appointments here than at most practices nearby. If you'd like to see a GP, say so when you book.",
    }),
    low: (pct, area) => ({
      measure: "gp",
      fact: `${pct} of appointments here were with a GP. That's fewer than at three in four ${area} practices.`,
      meaning:
        "You're more likely to see a nurse, pharmacist or another professional first. That's how the practice is staffed, and they're often the right person for the problem.",
    }),
  },
  faceToFace: {
    high: (pct, area) => ({
      measure: "faceToFace",
      fact: `${pct} of appointments here were face to face. That's more than at three in four ${area} practices.`,
      meaning:
        "Expect to be seen in person more often than at most practices nearby. If a phone call would suit you, you can ask for one.",
    }),
    low: (pct, area) => ({
      measure: "faceToFace",
      fact: `${pct} of appointments here were face to face. That's fewer than at three in four ${area} practices.`,
      meaning:
        "Expect a phone or online consultation first. You can ask to be seen in person if you need to be.",
    }),
  },
  missed: {
    high: (pct, area) => ({
      measure: "missed",
      fact: `${pct} of appointments here were missed. That's more than at three in four ${area} practices.`,
      meaning: "If you can't make an appointment, cancelling it frees it up for someone else.",
    }),
  },
};

const ORDER: ShareMeasure[] = ["sameDay", "bookedAhead", "gp", "faceToFace", "missed"];

/**
 * Readings for one practice, compared with comparable practices in the same
 * area and month. Returns null when no fair comparison can be made.
 */
export function practiceReadings(
  practice: PracticeMetrics,
  areaPractices: PracticeMetrics[],
  areaName: string,
): Reading[] | null {
  if (practice.notComparable.length > 0 || practice.appointments === 0) return null;
  const readings: Reading[] = [];
  for (const measure of ORDER) {
    const range = practiceShareRange(areaPractices, measure);
    const value = shareOf(practice, measure);
    if (!range || value === null) continue;
    const side: Side | null =
      value > range.upperQuartile ? "high" : value < range.lowerQuartile ? "low" : null;
    const rule = side ? RULES[measure]?.[side] : undefined;
    if (rule) readings.push(rule(formatPercent(value, 0), areaName));
  }
  // "Few same-day" and "many booked ahead" say the same thing; keep the clearer one.
  if (readings.some((r) => r.measure === "bookedAhead")) {
    return readings.filter((r) => !(r.measure === "sameDay" && r.fact.includes("fewer")));
  }
  return readings;
}
