import { describe, expect, it } from "vitest";
import type { AreaMetrics, PracticeMetrics } from "@/lib/data/schemas";
import { compareAreas } from "@/pipeline/assemble";
import {
  notComparableReasons,
  reviewStudentList,
  SMALL_LIST_THRESHOLD,
  STUDENT_PRACTICES,
} from "@/pipeline/comparability";
import { spread } from "@/pipeline/metrics";

describe("notComparableReasons", () => {
  it("flags listed student practices whatever their rate", () => {
    expect(notComparableReasons("B86110", 38_133)).toEqual(["student-list"]);
    expect(notComparableReasons("B83051", 8_502)).toEqual(["student-list"]);
  });

  it("flags lists under the threshold, but not at it", () => {
    expect(notComparableReasons("A00001", SMALL_LIST_THRESHOLD - 1)).toEqual(["small-list"]);
    expect(notComparableReasons("A00001", SMALL_LIST_THRESHOLD)).toEqual([]);
  });

  it("doesn't flag a missing or zero patient count as a small list", () => {
    expect(notComparableReasons("A00001", null)).toEqual([]);
    expect(notComparableReasons("A00001", 0)).toEqual([]);
  });

  it("can give more than one reason", () => {
    expect(notComparableReasons("B86110", 500)).toEqual(["student-list", "small-list"]);
  });

  it("records evidence for every listed practice", () => {
    for (const p of STUDENT_PRACTICES) expect(p.evidence.length).toBeGreaterThan(20);
  });
});

describe("reviewStudentList", () => {
  it("reports listed practices that are missing and student-sounding ones that aren't listed", () => {
    expect(
      reviewStudentList([
        { odsCode: "B86110", name: "LEEDS STUDENT MEDICAL PRACTICE" },
        { odsCode: "A00009", name: "FIXTURE UNIVERSITY HEALTH CENTRE" },
        { odsCode: "A00010", name: "FIXTURE STUDENTS UNION SURGERY" },
      ]),
    ).toEqual({
      missing: ["B83051", "B85062"],
      unlisted: ["A00009 FIXTURE UNIVERSITY HEALTH CENTRE"],
    });
  });
});

function area(slug: string, rates: number[]): AreaMetrics {
  return { slug, reportingPeriod: "2026-09", practiceSpread: spread(rates) } as AreaMetrics;
}

function practice(
  area: string,
  rate: number,
  notComparable: PracticeMetrics["notComparable"] = [],
) {
  return { area, appointmentsPer1000: rate, notComparable } as PracticeMetrics;
}

describe("compareAreas", () => {
  it("reports separated middle halves and counts practices above the other median", () => {
    const practices = [
      ...[100, 200, 300, 400, 900].map((r) => practice("a", r)),
      practice("a", 5, ["student-list"]),
      ...[350, 500, 600, 700, 800].map((r) => practice("b", r)),
    ];
    const result = compareAreas(
      area("a", [100, 200, 300, 400, 900]),
      area("b", [350, 500, 600, 700, 800]),
      practices,
    );
    expect(result).toEqual({
      reportingPeriod: "2026-09",
      areas: ["a", "b"],
      fullRangesOverlap: true,
      middleHalvesOverlap: false,
      aboveOtherMedian: [
        { area: "a", practices: 1, of: 5 },
        { area: "b", practices: 5, of: 5 },
      ],
    });
  });

  it("reports overlapping middle halves", () => {
    const result = compareAreas(area("a", [100, 200, 300]), area("b", [150, 250, 350]), []);
    expect(result?.middleHalvesOverlap).toBe(true);
  });

  it("returns null when an area has no comparable practices", () => {
    expect(compareAreas(area("a", []), area("b", [1]), [])).toBeNull();
  });
});
