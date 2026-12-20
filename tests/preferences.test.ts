import { describe, expect, it } from "vitest";
import { getTimeline } from "@/lib/data/load";
import { shareOf } from "@/lib/data/describe";
import {
  getPreference,
  PREFERENCES,
  preferenceRanking,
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

describe("preferenceRanking", () => {
  const pref = getPreference("same-day")!;
  const ranking = preferenceRanking(timeline, "leeds", pref);

  it("ranks every qualifying practice, and the top five match the list", () => {
    expect(ranking.practices.map((p) => p.rank)).toEqual(ranking.practices.map((_, i) => i + 1));
    const list = preferenceLists(timeline, "leeds")[0];
    expect(list.practices).toEqual(ranking.practices.slice(0, LIST_LENGTH));
    expect(list.total).toBe(ranking.practices.length);
  });

  it("marks the middle half inside the range of shares", () => {
    const shares = ranking.practices.map((p) => p.share);
    expect(ranking.middle!.low).toBeGreaterThanOrEqual(Math.min(...shares));
    expect(ranking.middle!.high).toBeLessThanOrEqual(Math.max(...shares));
    expect(ranking.middle!.low).toBeLessThan(ranking.middle!.high);
  });

  it("has a unique slug for every preference", () => {
    const slugs = PREFERENCES.map((p) => p.slug);
    expect(new Set(slugs).size).toBe(slugs.length);
    expect(getPreference("nope")).toBeUndefined();
  });
});
