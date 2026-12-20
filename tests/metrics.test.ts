import { describe, expect, it } from "vitest";
import {
  addBreakdown,
  addObservation,
  coverage,
  emptyBreakdown,
  per1000,
  quantile,
  spread,
} from "@/pipeline/metrics";

describe("per1000", () => {
  it("calculates appointments per 1,000 registered patients, unrounded", () => {
    expect(per1000(479_391, 926_264)).toBeCloseTo(517.553, 3);
    expect(per1000(90, 1000)).toBe(90);
  });

  it("returns null instead of dividing by a zero or missing denominator", () => {
    expect(per1000(10, 0)).toBeNull();
    expect(per1000(10, null)).toBeNull();
    expect(per1000(10, undefined)).toBeNull();
  });

  it("returns null for invalid counts", () => {
    expect(per1000(-1, 100)).toBeNull();
    expect(per1000(Number.NaN, 100)).toBeNull();
  });
});

describe("breakdowns", () => {
  it("adds each row once to every breakdown, so none double counts", () => {
    const b = emptyBreakdown();
    addObservation(b, {
      count: 60,
      interval: "Same Day",
      mode: "Face-to-Face",
      status: "Attended",
      hcpType: "GP",
    });
    addObservation(b, {
      count: 30,
      interval: "8 to 14 Days",
      mode: "Telephone",
      status: "DNA",
      hcpType: "Other Practice staff",
    });
    expect(b.appointments).toBe(90);
    for (const part of [b.intervals, b.modes, b.statuses, b.hcpTypes]) {
      expect(Object.values(part).reduce((s, n) => s + n, 0)).toBe(90);
    }
    expect(b.intervals["8 to 14 Days"]).toBe(30);
  });

  it("adds breakdowns together", () => {
    const a = emptyBreakdown();
    addObservation(a, {
      count: 5,
      interval: "1 Day",
      mode: "Home Visit",
      status: "Unknown",
      hcpType: "Unknown",
    });
    const total = emptyBreakdown();
    addBreakdown(total, a);
    addBreakdown(total, a);
    expect(total.appointments).toBe(10);
    expect(total.modes["Home Visit"]).toBe(10);
  });
});

describe("quantile and spread", () => {
  it("interpolates like Excel's QUARTILE.INC", () => {
    expect(quantile([1, 2, 3, 4], 0.25)).toBe(1.75);
    expect(quantile([1, 2, 3, 4], 0.5)).toBe(2.5);
    expect(quantile([7], 0.75)).toBe(7);
  });

  it("summarises practice rates and handles none", () => {
    expect(spread([300, 100, 200])).toEqual({
      practices: 3,
      min: 100,
      lowerQuartile: 150,
      median: 200,
      upperQuartile: 250,
      max: 300,
    });
    expect(spread([])).toBeNull();
  });
});

describe("coverage", () => {
  it("reports practice and patient coverage separately", () => {
    expect(coverage(4, 3, 1000, 900)).toEqual({
      practicesExpected: 4,
      practicesIncluded: 3,
      practiceCoverage: 0.75,
      patientsExpected: 1000,
      patientsIncluded: 900,
      patientCoverage: 0.9,
    });
  });

  it("doesn't divide by zero when nothing is expected", () => {
    expect(coverage(0, 0, 0, 0).practiceCoverage).toBe(0);
  });
});
