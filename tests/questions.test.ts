import { describe, expect, it } from "vitest";
import { getPeriod, getPracticeHistory } from "@/lib/data/load";
import {
  describeRateChange,
  measurePosition,
  nearbyPractices,
  postcodeDistrict,
  yearBefore,
  yearChange,
  type YearChange,
} from "@/lib/data/questions";

describe("postcodeDistrict and yearBefore", () => {
  it("takes the outward part of a postcode", () => {
    expect(postcodeDistrict("ls6 2af")).toBe("LS6");
    expect(postcodeDistrict(null)).toBeNull();
  });

  it("finds the same month a year earlier", () => {
    expect(yearBefore("2026-10")).toBe("2025-10");
    expect(yearBefore("2026-01")).toBe("2025-01");
  });
});

describe("nearbyPractices", () => {
  const month = getPeriod().practices;

  it("uses the postcode district, includes the practice itself and sorts by name", () => {
    const p = month.find((x) => x.odsCode === "B86005")!;
    const nearby = nearbyPractices(p, month)!;
    expect(nearby.basis).toBe("district");
    expect(nearby.label).toBe("LS11");
    expect(nearby.practices.map((x) => x.odsCode)).toContain("B86005");
    expect(nearby.practices.every((x) => x.postcode?.startsWith("LS11 "))).toBe(true);
    const names = nearby.practices.map((x) => x.name);
    expect(names).toEqual([...names].sort((a, b) => a.localeCompare(b, "en-GB")));
  });

  it("falls back to the primary care network when the district has too few practices", () => {
    const p = month.find((x) => x.odsCode === "B86005")!;
    const alone = { ...p, postcode: "ZZ1 1ZZ" };
    const nearby = nearbyPractices(alone, [alone, ...month.filter((x) => x !== p)]);
    expect(nearby?.basis).toBe("pcn");
    expect(nearby!.practices.every((x) => x.pcnCode === p.pcnCode)).toBe(true);
  });
});

describe("measurePosition", () => {
  const data = getPeriod();
  const leeds = data.practices.filter((p) => p.area === "leeds");

  it("gives no position for a practice that isn't comparable", () => {
    const student = leeds.find((p) => p.odsCode === "B86110")!;
    expect(measurePosition(student, leeds, "sameDay")).toBeNull();
  });

  it("puts about half of comparable practices in the typical range", () => {
    const comparable = leeds.filter((p) => p.notComparable.length === 0);
    const typical = comparable.filter((p) => measurePosition(p, leeds, "gp") === "typical");
    expect(typical.length / comparable.length).toBeGreaterThan(0.4);
    expect(typical.length / comparable.length).toBeLessThan(0.6);
  });
});

describe("yearChange", () => {
  it("compares the latest month with the same month a year earlier", () => {
    const h = getPracticeHistory("B86005")!;
    const change = yearChange(h.history, h.latestPeriod)!;
    expect(change.from).toBe("2025-10");
    expect(change.to).toBe("2026-10");
    expect(change.now.odsCode).toBe("B86005");
  });

  it("returns null for a practice missing from either month", () => {
    const h = getPracticeHistory("B86623")!;
    expect(yearChange(h.history, h.latestPeriod)).toBeNull();
  });

  it("describes small changes as steady and larger ones by size", () => {
    const c = (rateChange: number | null) => ({ rateChange }) as YearChange;
    expect(describeRateChange(c(0.03))).toMatch(/^About the same/);
    expect(describeRateChange(c(0.236))).toBe(
      "24% more appointments per patient than a year earlier.",
    );
    expect(describeRateChange(c(-0.12))).toBe(
      "12% fewer appointments per patient than a year earlier.",
    );
    expect(describeRateChange(c(null))).toMatch(/can't be compared/);
  });
});
