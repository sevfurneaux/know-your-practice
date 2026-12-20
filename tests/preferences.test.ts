import { describe, expect, it } from "vitest";
import { getTimeline } from "@/lib/data/load";
import { shareOf } from "@/lib/data/describe";
import {
  LIST_LENGTH,
  POOLED_MONTHS,
  pooledBreakdown,
  preferenceLists,
} from "@/lib/data/preferences";

const timeline = getTimeline();
const recent = timeline.slice(-POOLED_MONTHS);

describe("pooledBreakdown", () => {
  it("adds a practice's appointments across months", () => {
    const pooled = pooledBreakdown(recent, "B86005")!;
    const sum = recent.reduce(
      (s, m) => s + (m.practices.find((p) => p.odsCode === "B86005")?.appointments ?? 0),
      0,
    );
    expect(pooled.months).toBe(POOLED_MONTHS);
    expect(pooled.breakdown.appointments).toBe(sum);
  });

  it("returns null for a practice with no appointments in those months", () => {
    expect(pooledBreakdown(recent, "B86623")).toBeNull();
  });
});

describe("preferenceLists", () => {
  for (const area of ["leeds", "bradford-district-and-craven"]) {
    const lists = preferenceLists(timeline, area);

    it(`gives ${area} four lists of ${LIST_LENGTH}, highest share first`, () => {
      expect(lists.map((l) => l.measure)).toEqual(["sameDay", "bookedAhead", "gp", "faceToFace"]);
      for (const l of lists) {
        expect(l.practices).toHaveLength(LIST_LENGTH);
        const shares = l.practices.map((p) => p.share);
        expect(shares).toEqual([...shares].sort((a, b) => b - a));
      }
    });

    it(`lists only comparable ${area} practices, with pooled shares`, () => {
      const latest = recent[recent.length - 1].practices;
      for (const l of lists) {
        for (const entry of l.practices) {
          const p = latest.find((x) => x.odsCode === entry.odsCode)!;
          expect(p.area).toBe(area);
          expect(p.notComparable).toEqual([]);
          const pooled = pooledBreakdown(recent, entry.odsCode)!;
          expect(entry.share).toBeCloseTo(shareOf(pooled.breakdown, l.measure)!, 10);
        }
      }
    });
  }

  it("never lists a student practice", () => {
    const codes = preferenceLists(timeline, "leeds").flatMap((l) =>
      l.practices.map((p) => p.odsCode),
    );
    expect(codes).not.toContain("B86110");
  });
});
