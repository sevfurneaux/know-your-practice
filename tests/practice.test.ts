/** Practice pages: history across months and position sentences. */
import { describe, expect, it } from "vitest";
import { describePosition, practiceShareRange, shareOf } from "@/lib/data/describe";
import { getAllPracticeCodes, getPeriod, getPracticeHistory, getTimeline } from "@/lib/data/load";

const spread = {
  practices: 10,
  min: 100,
  lowerQuartile: 400,
  median: 500,
  upperQuartile: 600,
  max: 900,
};

describe("describePosition", () => {
  it("places a rate within, below or above the middle half", () => {
    expect(describePosition(500, spread, "Leeds", true)).toBe(
      "500 per 1,000 is within the middle half of Leeds practices (400 to 600).",
    );
    expect(describePosition(300, spread, "Leeds", true)).toMatch(/is below the middle half/);
    expect(describePosition(700, spread, "Leeds", true)).toMatch(/is above the middle half/);
  });

  it("doesn't place practices that aren't comparable or have no rate", () => {
    expect(describePosition(250, spread, "Leeds", false)).toMatch(/isn't comparable/);
    expect(describePosition(null, spread, "Leeds", true)).toMatch(/no rate/);
  });
});

describe("practice history", () => {
  const months = getTimeline();

  it("has a page for every practice in any loaded month", () => {
    const codes = getAllPracticeCodes();
    expect(codes).toContain("B86110");
    expect(codes).toContain("B86623");
    expect(new Set(codes).size).toBe(codes.length);
  });

  it("returns one entry per loaded month", () => {
    const h = getPracticeHistory("B86110")!;
    expect(h.history).toHaveLength(months.length);
    expect(h.inLatestPeriod).toBe(true);
    expect(h.latest.area.slug).toBe("leeds");
  });

  it("marks a practice missing from the latest month and keeps its last month", () => {
    const h = getPracticeHistory("B86623")!;
    expect(h.inLatestPeriod).toBe(false);
    expect(h.latest.period).toBe("2026-05");
    expect(h.latest.practice.notComparable).toContain("small-list");
  });

  it("returns null for an unknown practice", () => {
    expect(getPracticeHistory("ZZZ999")).toBeNull();
  });
});

describe("shares and ranges", () => {
  const data = getPeriod();
  const leeds = data.practices.filter((p) => p.area === "leeds");

  it("works out a share of the same month's total", () => {
    const area = data.areas.find((a) => a.slug === "leeds")!;
    expect(shareOf(area, "gp")).toBeCloseTo(area.hcpTypes.GP / area.appointments, 12);
  });

  it("gives no share when there are no appointments", () => {
    expect(shareOf({ ...leeds[0], appointments: 0 }, "gp")).toBeNull();
  });

  it("ranges only over comparable practices, in order", () => {
    const r = practiceShareRange(leeds, "sameDay")!;
    expect(r.practices).toBe(
      leeds.filter((p) => p.notComparable.length === 0 && p.appointments > 0).length,
    );
    expect(r.min).toBeLessThanOrEqual(r.lowerQuartile);
    expect(r.lowerQuartile).toBeLessThanOrEqual(r.upperQuartile);
    expect(r.upperQuartile).toBeLessThanOrEqual(r.max);
  });
});
