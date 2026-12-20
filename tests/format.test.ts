import { describe, expect, it } from "vitest";
import {
  formatDate,
  formatInteger,
  formatPercent,
  formatPeriod,
  formatRate,
  listWords,
  practiceName,
  shareLevel,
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

  it("capitalises words in brackets, keeping short ones as acronyms", () => {
    expect(practiceName("THE SPRINGFIELD SURGERY (BINGLEY)")).toBe(
      "The Springfield Surgery (Bingley)",
    );
    expect(practiceName("MODALITY PARTNERSHIP (AWC)")).toBe("Modality Partnership (AWC)");
  });

  it("keeps two-letter initials after Dr in capitals", () => {
    expect(practiceName("DR IA GILKAR & PARTNERS")).toBe("Dr IA Gilkar & Partners");
    expect(practiceName("DR GILKAR")).toBe("Dr Gilkar");
  });
});

describe("shareLevel", () => {
  it("uses fixed 20-point steps from 1 to 5", () => {
    expect([0, 0.19, 0.2, 0.39, 0.4, 0.6, 0.79, 0.8, 1].map(shareLevel)).toEqual([
      1, 1, 2, 2, 3, 4, 4, 5, 5,
    ]);
  });
});
