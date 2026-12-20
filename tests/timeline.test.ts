/**
 * Month-by-month sentences, checked against small made-up series and the
 * real October 2025 to October 2026 output.
 */
import { describe, expect, it } from "vitest";
import { getTimeline } from "@/lib/data/load";
import {
  areaSeries,
  describeMedianConsistency,
  describeOverlapMonths,
  describeRange,
  describeSeason,
  describeShareConsistency,
  englandSeries,
  type MonthData,
  type Series,
  type TimelinePoint,
} from "@/lib/data/timeline";
import { niceMax } from "@/components/TrendChart";

function pt(period: string, median: number | null, gp = 0.5): TimelinePoint {
  return {
    period,
    rate: median,
    spread:
      median === null
        ? null
        : {
            practices: 10,
            min: 0,
            lowerQuartile: median - 50,
            median,
            upperQuartile: median + 50,
            max: median + 100,
          },
    shares: { gp, sameDay: 0.4, faceToFace: 0.6, missed: 0.04 },
  };
}

const a: Series = {
  key: "a",
  label: "Area A",
  points: [pt("2026-01", 400, 0.5), pt("2026-02", 500, 0.5), pt("2026-03", 450, 0.3)],
};
const b: Series = {
  key: "b",
  label: "Area B",
  points: [pt("2026-01", 600, 0.4), pt("2026-02", 450, 0.4), pt("2026-03", 650, 0.4)],
};

describe("month-by-month sentences", () => {
  it("counts months where each median was higher, naming the area the data favours", () => {
    expect(describeMedianConsistency(a, b)).toBe(
      "Area B's median practice recorded more appointments per 1,000 registered patients than Area A's in 2 of 3 months.",
    );
  });

  it("only pairs months both areas have", () => {
    const short: Series = { ...b, points: b.points.slice(0, 1) };
    expect(describeMedianConsistency(a, short)).toMatch(/in 1 of 1 months\.$/);
  });

  it("skips months without a spread", () => {
    const gappy: Series = { ...a, points: [pt("2026-01", null), ...a.points.slice(1)] };
    expect(describeMedianConsistency(gappy, b)).toMatch(/of 2 months\.$/);
  });

  it("describes the highest and lowest month", () => {
    expect(describeSeason(a)).toBe(
      "Over 3 months, Area A's median practice ranged from 400 per 1,000 in January 2026 to 500 in February 2026.",
    );
    expect(describeSeason({ ...a, points: a.points.slice(0, 1) })).toBeNull();
  });

  it("describes share consistency", () => {
    expect(describeShareConsistency(a, b, "gp", "of appointments with a GP")).toBe(
      "Area A had the higher share of appointments with a GP in 2 of 3 months.",
    );
  });

  it("describes the date range", () => {
    expect(describeRange(a)).toBe("January 2026 to March 2026");
  });

  it("lists the months when middle halves didn't overlap", () => {
    const months = ["2026-01", "2026-02", "2026-03"].map(
      (period, i) =>
        ({
          period,
          areas: [],
          england: {} as MonthData["england"],
          comparisons: [
            {
              reportingPeriod: period,
              areas: ["a", "b"],
              fullRangesOverlap: true,
              middleHalvesOverlap: i !== 1,
              aboveOtherMedian: [
                { area: "a", practices: 1, of: 2 },
                { area: "b", practices: 1, of: 2 },
              ],
            },
          ],
        }) as MonthData,
    );
    expect(describeOverlapMonths(months, ["a", "b"])).toBe(
      "The middle halves of the two areas' practices overlapped in 2 of 3 months. They didn't in February 2026.",
    );
  });
});

describe("chart axis", () => {
  it("rounds up to a tidy maximum", () => {
    expect(niceMax(824)).toBe(1000);
    expect(niceMax(0.57)).toBe(0.6);
    expect(niceMax(0)).toBe(1);
  });
});

describe("real data, October 2025 to October 2026", () => {
  const months = getTimeline();
  const leeds = areaSeries(months, "leeds")!;
  const bradford = areaSeries(months, "bradford-district-and-craven")!;

  it("has every month for both areas and England", () => {
    expect(leeds.points.length).toBe(months.length);
    expect(bradford.points.length).toBe(months.length);
    expect(englandSeries(months).points.length).toBe(months.length);
  });

  it("finds Bradford's median practice higher in every month loaded", () => {
    expect(describeMedianConsistency(leeds, bradford)).toBe(
      `Bradford District and Craven's median practice recorded more appointments per 1,000 registered patients than Leeds's in ${months.length} of ${months.length} months.`,
    );
  });

  it("matches the pipeline's overlap flags for June, July and September 2026", () => {
    expect(describeOverlapMonths(months, ["leeds", "bradford-district-and-craven"])).toBe(
      "The middle halves of the two areas' practices overlapped in 10 of 13 months. They didn't in June 2026, July 2026 and September 2026.",
    );
  });
});
