/**
 * Presentation helpers: shares of counts the pipeline already produced, and
 * plain-English sentences built from the data. No new metrics are calculated.
 */
import { formatInteger, formatRate, listWords } from "@/lib/format";
import { REASON_LABELS } from "./labels";
import type {
  AppointmentBreakdown,
  AreaComparison,
  AreaMetrics,
  NotComparableReason,
  PracticeMetrics,
} from "./schemas";

/** Each category's share of the same total, in source order. */
export function shares<K extends string>(
  counts: Record<K, number>,
  total: number,
): { key: K; count: number; share: number }[] {
  return (Object.entries(counts) as [K, number][]).map(([key, count]) => ({
    key,
    count,
    share: total > 0 ? count / total : 0,
  }));
}

export function intervalShares(b: AppointmentBreakdown) {
  return shares(b.intervals, b.appointments);
}

export function modeShares(b: AppointmentBreakdown) {
  return shares(b.modes, b.appointments);
}

/** "The middle half of Leeds practices recorded 426 to 631 …" */
export function describeSpread(area: AreaMetrics): string {
  const s = area.practiceSpread;
  if (!s) return `There aren't enough comparable practices in ${area.name} to show a range.`;
  return (
    `The middle half of ${area.name} practices recorded ${formatRate(s.lowerQuartile)} to ` +
    `${formatRate(s.upperQuartile)} appointments per 1,000 registered patients, with a median of ` +
    `${formatRate(s.median)}.`
  );
}

export function describeNotComparable(count: number): string | null {
  if (count === 0) return null;
  return count === 1
    ? "1 practice isn't comparable with the others and is left out of the range."
    : `${formatInteger(count)} practices aren't comparable with the others and are left out of the range.`;
}

/**
 * Describes how two areas' practice ranges overlap, from the pipeline's
 * comparison. It reports whatever the data shows and never ranks the areas.
 */
export function describeOverlap(c: AreaComparison, a: AreaMetrics, b: AreaMetrics): string {
  const [aboveA, aboveB] = c.aboveOtherMedian;
  const ranges = c.middleHalvesOverlap
    ? `The middle halves of the two areas' practices overlap.`
    : c.fullRangesOverlap
      ? `The full ranges overlap, but the middle halves don't: typical practices in the two areas recorded different levels of activity.`
      : `The two areas' ranges don't overlap at all.`;
  return (
    `${ranges} ${formatInteger(aboveA.practices)} of ${formatInteger(aboveA.of)} ${a.name} practices ` +
    `recorded more than the ${b.name} median, and ${formatInteger(aboveB.practices)} of ` +
    `${formatInteger(aboveB.of)} ${b.name} practices recorded more than the ${a.name} median.`
  );
}

export function describeReasons(reasons: NotComparableReason[]): string {
  return listWords(reasons.map((r) => REASON_LABELS[r].short));
}

/**
 * Where a practice's rate sits within its area's comparable practices, in
 * words. It never ranks the practice against named others.
 */
export function describePosition(
  rate: number | null,
  spread: AreaMetrics["practiceSpread"],
  areaName: string,
  comparable: boolean,
): string {
  if (rate === null)
    return "There's no rate for this practice, because a figure it needs is missing.";
  if (!comparable) {
    return `This practice isn't comparable with others in ${areaName}, so it isn't placed within their range.`;
  }
  if (!spread) return `There aren't enough comparable practices in ${areaName} to show a range.`;
  const range = `${formatRate(spread.lowerQuartile)} to ${formatRate(spread.upperQuartile)}`;
  if (rate < spread.lowerQuartile) {
    return `${formatRate(rate)} per 1,000 is below the middle half of ${areaName} practices (${range}).`;
  }
  if (rate > spread.upperQuartile) {
    return `${formatRate(rate)} per 1,000 is above the middle half of ${areaName} practices (${range}).`;
  }
  return `${formatRate(rate)} per 1,000 is within the middle half of ${areaName} practices (${range}).`;
}

export type ShareMeasure = "gp" | "sameDay" | "bookedAhead" | "faceToFace" | "missed";

/** Each measure's count, as a share of the same total. "Booked ahead" is 8 or more days. */
export function shareOf(b: AppointmentBreakdown, measure: ShareMeasure): number | null {
  if (b.appointments === 0) return null;
  const i = b.intervals;
  const count = {
    gp: () => b.hcpTypes.GP,
    sameDay: () => i["Same Day"],
    bookedAhead: () =>
      i["8 to 14 Days"] + i["15 to 21 Days"] + i["22 to 28 Days"] + i["More than 28 Days"],
    faceToFace: () => b.modes["Face-to-Face"],
    missed: () => b.statuses.DNA,
  }[measure]();
  return count / b.appointments;
}

/** Lowest, middle half and highest share across comparable practices with appointments. */
export function practiceShareRange(practices: PracticeMetrics[], measure: ShareMeasure) {
  const values = practices
    .filter((p) => p.notComparable.length === 0 && p.appointments > 0)
    .map((p) => shareOf(p, measure)!)
    .sort((x, y) => x - y);
  if (values.length < 4) return null;
  const q = (f: number) => {
    const i = (values.length - 1) * f;
    const lo = Math.floor(i);
    return values[lo] + (values[Math.ceil(i)] - values[lo]) * (i - lo);
  };
  return {
    practices: values.length,
    min: values[0],
    lowerQuartile: q(0.25),
    upperQuartile: q(0.75),
    max: values[values.length - 1],
  };
}

/**
 * The comparison for two areas, in the order asked for. The pipeline stores
 * each pair once, so a reversed pair is flipped to match.
 */
export function findComparison(
  comparisons: AreaComparison[],
  a: string,
  b: string,
): AreaComparison | undefined {
  const same = comparisons.find((c) => c.areas[0] === a && c.areas[1] === b);
  if (same) return same;
  const other = comparisons.find((c) => c.areas[0] === b && c.areas[1] === a);
  if (!other) return undefined;
  return {
    ...other,
    areas: [a, b],
    aboveOtherMedian: [other.aboveOtherMedian[1], other.aboveOtherMedian[0]],
  };
}
