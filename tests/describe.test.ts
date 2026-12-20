/**
 * The sentences the site shows come from the data. These tests use the real
 * September 2026 output, so a change in the data can't quietly leave a
 * sentence saying something the numbers no longer show.
 */
import { describe, expect, it } from "vitest";
import {
  describeNotComparable,
  describeOverlap,
  describeSpread,
  findComparison,
  intervalShares,
  shares,
} from "@/lib/data/describe";
import {
  MIN_PERIODS_TO_COMPARE,
  canCompare,
  getArea,
  getManifest,
  getPeriod,
} from "@/lib/data/load";
import type { AreaComparison, AreaMetrics } from "@/lib/data/schemas";

const data = getPeriod("2026-09");
const leeds = data.areas.find((a) => a.slug === "leeds")!;
const bradford = data.areas.find((a) => a.slug === "bradford-district-and-craven")!;

describe("loading processed data", () => {
  it("finds the latest period from the manifest", () => {
    const { latestPeriod, periods } = getManifest();
    expect(periods).toContain("2026-09");
    expect(latestPeriod).toBe([...periods].sort().at(-1));
    expect(getPeriod().period).toBe(latestPeriod);
  });

  it("returns an area with only its own practices", () => {
    const area = getArea("leeds", "2026-09")!;
    expect(area.practices).toHaveLength(84);
    expect(area.practices.every((p) => p.area === "leeds")).toBe(true);
  });

  it("returns null for an unknown area", () => {
    expect(getArea("york")).toBeNull();
  });

  it("holds comparisons until enough months are loaded", () => {
    expect(canCompare()).toBe(getManifest().periods.length >= MIN_PERIODS_TO_COMPARE);
  });
});

describe("shares", () => {
  it("divides each count by the same total", () => {
    expect(shares({ a: 1, b: 3 }, 4)).toEqual([
      { key: "a", count: 1, share: 0.25 },
      { key: "b", count: 3, share: 0.75 },
    ]);
  });

  it("returns zero shares for a zero total", () => {
    expect(shares({ a: 0 }, 0)[0].share).toBe(0);
  });

  it("adds up to the whole for real interval data", () => {
    const total = intervalShares(leeds).reduce((sum, r) => sum + r.share, 0);
    expect(total).toBeCloseTo(1, 10);
  });
});

describe("sentences from the data", () => {
  it("describes the middle half and median", () => {
    expect(describeSpread(leeds)).toBe(
      "The middle half of Leeds practices recorded 426 to 631 appointments per 1,000 registered patients, with a median of 530.",
    );
  });

  it("explains a missing spread instead of inventing one", () => {
    const empty: AreaMetrics = { ...leeds, practiceSpread: null };
    expect(describeSpread(empty)).toMatch(/aren't enough comparable practices/);
  });

  it("counts practices that aren't comparable", () => {
    expect(describeNotComparable(0)).toBeNull();
    expect(describeNotComparable(1)).toMatch(/^1 practice isn't/);
    expect(describeNotComparable(2)).toMatch(/^2 practices aren't/);
  });

  it("describes the real Leeds and Bradford overlap", () => {
    const c = data.comparisons[0];
    expect(describeOverlap(c, leeds, bradford)).toBe(
      "The full ranges overlap, but the middle halves don't: typical practices in the two areas recorded different levels of activity. " +
        "12 of 83 Leeds practices recorded more than the Bradford District and Craven median, and 49 of 54 Bradford District and Craven practices recorded more than the Leeds median.",
    );
  });

  it("says when middle halves overlap, or ranges don't overlap at all", () => {
    const c = data.comparisons[0];
    const overlapping: AreaComparison = { ...c, middleHalvesOverlap: true };
    const apart: AreaComparison = { ...c, fullRangesOverlap: false, middleHalvesOverlap: false };
    expect(describeOverlap(overlapping, leeds, bradford)).toMatch(
      /^The middle halves .* overlap\./,
    );
    expect(describeOverlap(apart, leeds, bradford)).toMatch(/^The two areas' ranges don't overlap/);
  });
});

describe("findComparison", () => {
  const c = {
    reportingPeriod: "2026-09",
    areas: ["a", "b"] as [string, string],
    fullRangesOverlap: true,
    middleHalvesOverlap: true,
    aboveOtherMedian: [
      { area: "a", practices: 1, of: 10 },
      { area: "b", practices: 7, of: 20 },
    ] as AreaComparison["aboveOtherMedian"],
  };

  it("returns a stored pair as it is", () => {
    expect(findComparison([c], "a", "b")).toBe(c);
  });

  it("flips a reversed pair to match the order asked for", () => {
    const r = findComparison([c], "b", "a")!;
    expect(r.areas).toEqual(["b", "a"]);
    expect(r.aboveOtherMedian.map((x) => x.area)).toEqual(["b", "a"]);
  });

  it("returns nothing for an unknown pair", () => {
    expect(findComparison([c], "a", "z")).toBeUndefined();
  });
});
