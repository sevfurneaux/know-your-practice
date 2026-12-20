import { describe, expect, it } from "vitest";
import {
  formatDate,
  formatInteger,
  formatPercent,
  formatPeriod,
  formatRate,
  listWords,
  practiceName,
} from "@/lib/format";

describe("formatInteger", () => {
  it("adds UK thousands separators", () => {
    expect(formatInteger(12500)).toBe("12,500");
  });

  it("rounds to a whole number", () => {
    expect(formatInteger(999.6)).toBe("1,000");
  });

  it("refuses values that aren't finite numbers", () => {
    expect(() => formatInteger(Number.NaN)).toThrow(RangeError);
  });
});

describe("display formatting", () => {
  it("formats rates, with null as not available", () => {
    expect(formatRate(517.55)).toBe("518");
    expect(formatRate(null)).toBe("Not available");
  });

  it("formats shares as percentages", () => {
    expect(formatPercent(0.4436)).toBe("44.4%");
    expect(formatPercent(1)).toBe("100.0%");
  });

  it("formats periods and dates in words", () => {
    expect(formatPeriod("2026-09")).toBe("September 2026");
    expect(formatDate("2026-09-01")).toBe("1 September 2026");
    expect(() => formatPeriod("2026-13")).toThrow(RangeError);
  });

  it("joins lists in plain English", () => {
    expect(listWords(["a"])).toBe("a");
    expect(listWords(["a", "b", "c"])).toBe("a, b and c");
  });

  it("makes capitalised practice names readable", () => {
    expect(practiceName("LEEDS STUDENT MEDICAL PRACTICE")).toBe("Leeds Student Medical Practice");
    expect(practiceName("DR I M RAJA & PARTNER")).toBe("Dr I M Raja & Partner");
    expect(practiceName("ONE MEDICARE - THE LIGHT")).toBe("One Medicare - The Light");
    expect(practiceName("LSMP AND THE LIGHT PCN")).toBe("LSMP And The Light PCN");
  });
});
