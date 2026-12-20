import { describe, expect, it } from "vitest";
import { formatInteger } from "@/lib/format";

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
