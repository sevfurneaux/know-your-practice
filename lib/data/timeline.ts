/**
 * Month-by-month series built from the processed data the pipeline already
 * wrote. Nothing here calculates a new metric: each point is a figure from
 * one month's files, or a share of that month's own total.
 */
import { formatPeriod, formatRate, listWords } from "@/lib/format";
import { findComparison } from "./describe";
import type { AppointmentBreakdown, AreaComparison, AreaMetrics, Spread } from "./schemas";

export interface TimelinePoint {
  period: string;
  spread: Spread | null;
  /** Appointments per 1,000 across all practices in the area. */
  rate: number | null;
  shares: {
    gp: number;
    sameDay: number;
    faceToFace: number;
    missed: number;
  };
}

export interface Series {
  key: string;
  label: string;
  points: TimelinePoint[];
}

export interface MonthData {
  period: string;
  areas: AreaMetrics[];
  england: AppointmentBreakdown & {
    practiceSpread: Spread | null;
    appointmentsPer1000: number | null;
  };
  comparisons: AreaComparison[];
}

function share(count: number, total: number): number {
  return total > 0 ? count / total : 0;
}

function point(
  period: string,
  m: AppointmentBreakdown & { practiceSpread: Spread | null; appointmentsPer1000: number | null },
): TimelinePoint {
  return {
    period,
    spread: m.practiceSpread,
    rate: m.appointmentsPer1000,
    shares: {
      gp: share(m.hcpTypes.GP, m.appointments),
      sameDay: share(m.intervals["Same Day"], m.appointments),
      faceToFace: share(m.modes["Face-to-Face"], m.appointments),
      missed: share(m.statuses.DNA, m.appointments),
    },
  };
}

/** One area's series, in period order. Months without that area are left out. */
export function areaSeries(months: MonthData[], slug: string): Series | null {
  const points: TimelinePoint[] = [];
  let label = slug;
  for (const month of sortMonths(months)) {
    const area = month.areas.find((a) => a.slug === slug);
    if (!area) continue;
    label = area.name;
    points.push(point(month.period, area));
  }
  return points.length ? { key: slug, label, points } : null;
}

export function englandSeries(months: MonthData[]): Series {
  return {
    key: "england",
    label: "England",
    points: sortMonths(months).map((m) => point(m.period, m.england)),
  };
}

function sortMonths(months: MonthData[]): MonthData[] {
  return [...months].sort((a, b) => a.period.localeCompare(b.period));
}

/** Months both series have, paired up. */
function paired(a: Series, b: Series): [TimelinePoint, TimelinePoint][] {
  const byPeriod = new Map(b.points.map((p) => [p.period, p]));
  return a.points.flatMap((p) => {
    const other = byPeriod.get(p.period);
    return other ? [[p, other] as [TimelinePoint, TimelinePoint]] : [];
  });
}

function monthList(periods: string[]): string {
  return listWords(periods.map(formatPeriod));
}

/**
 * How often one area's median practice recorded more than the other's. It
 * states the count both ways round, so it never picks a side in advance.
 */
export function describeMedianConsistency(a: Series, b: Series): string {
  const months = paired(a, b).filter(([x, y]) => x.spread && y.spread);
  const total = months.length;
  if (total === 0)
    return "There aren't enough months with comparable practices to compare medians.";
  const aHigher = months.filter(([x, y]) => x.spread!.median > y.spread!.median).length;
  const bHigher = months.filter(([x, y]) => y.spread!.median > x.spread!.median).length;
  const [higher, lower, count] = aHigher >= bHigher ? [a, b, aHigher] : [b, a, bHigher];
  if (count === 0) {
    return `The two areas' median practices recorded the same in all ${total} months.`;
  }
  return (
    `${higher.label}'s median practice recorded more appointments per 1,000 registered patients ` +
    `than ${lower.label}'s in ${count} of ${total} months.`
  );
}

/** How many months the middle halves of the two areas' practices overlapped. */
export function describeOverlapMonths(months: MonthData[], areas: [string, string]): string | null {
  const rows = sortMonths(months).flatMap((m) => {
    const c = findComparison(m.comparisons, areas[0], areas[1]);
    return c ? [{ period: m.period, overlap: c.middleHalvesOverlap }] : [];
  });
  if (rows.length === 0) return null;
  const overlapping = rows.filter((r) => r.overlap);
  const apart = rows.filter((r) => !r.overlap).map((r) => r.period);
  if (apart.length === 0) {
    return `The middle halves of the two areas' practices overlapped in all ${rows.length} months.`;
  }
  if (overlapping.length === 0) {
    return `The middle halves of the two areas' practices didn't overlap in any of the ${rows.length} months.`;
  }
  return (
    `The middle halves of the two areas' practices overlapped in ${overlapping.length} of ` +
    `${rows.length} months. They didn't in ${monthList(apart)}.`
  );
}

/** The months with the highest and lowest median practice. */
export function describeSeason(series: Series): string | null {
  const withSpread = series.points.filter((p) => p.spread);
  if (withSpread.length < 2) return null;
  const sorted = [...withSpread].sort((x, y) => x.spread!.median - y.spread!.median);
  const low = sorted[0];
  const high = sorted[sorted.length - 1];
  return (
    `Over ${withSpread.length} months, ${series.label}'s median practice ranged from ` +
    `${formatRate(low.spread!.median)} per 1,000 in ${formatPeriod(low.period)} to ` +
    `${formatRate(high.spread!.median)} in ${formatPeriod(high.period)}.`
  );
}

/** "October 2025 to October 2026", or one month on its own. */
export function describeRange(series: Series): string {
  const first = series.points[0]?.period;
  const last = series.points.at(-1)?.period;
  if (!first || !last) return "";
  return first === last ? formatPeriod(first) : `${formatPeriod(first)} to ${formatPeriod(last)}`;
}

export type ShareKey = keyof TimelinePoint["shares"];

/** How often each area had the higher share of a measure, over the months both have. */
export function describeShareConsistency(
  a: Series,
  b: Series,
  key: ShareKey,
  what: string,
): string {
  const months = paired(a, b);
  const aHigher = months.filter(([x, y]) => x.shares[key] > y.shares[key]).length;
  const bHigher = months.filter(([x, y]) => y.shares[key] > x.shares[key]).length;
  const [higher, count] = aHigher >= bHigher ? [a, aHigher] : [b, bHigher];
  return `${higher.label} had the higher share ${what} in ${count} of ${months.length} months.`;
}
