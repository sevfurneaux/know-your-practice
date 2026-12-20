import { describe, expect, it } from "vitest";
import {
  DataError,
  normaliseLabel,
  normaliseOdsCode,
  optional,
  parseCount,
  toInterval,
  toMode,
} from "@/pipeline/normalise";

describe("normaliseOdsCode", () => {
  it("trims and upper-cases codes", () => {
    expect(normaliseOdsCode(" b86110 ")).toBe("B86110");
  });

  it("accepts Y-prefixed codes with letters", () => {
    expect(normaliseOdsCode("Y02002")).toBe("Y02002");
  });

  it.each(["", "B8611", "B861100", "B86-10", "86110B "])("rejects %j", (raw) => {
    expect(() => normaliseOdsCode(raw)).toThrow(DataError);
  });
});

describe("labels", () => {
  it("collapses the double spaces in the source's interval labels", () => {
    expect(normaliseLabel("8  to 14 Days")).toBe("8 to 14 Days");
    expect(toInterval(" 22  to 28 Days")).toBe("22 to 28 Days");
  });

  it("accepts the source's exact mode labels", () => {
    expect(toMode("Video Conference/Online")).toBe("Video Conference/Online");
  });

  it("fails on a category it doesn't know, instead of guessing", () => {
    expect(() => toInterval("29 to 35 Days")).toThrow(/Unknown booking interval/);
    expect(() => toMode("Face to Face")).toThrow(DataError);
  });
});

describe("parseCount", () => {
  it("parses whole numbers", () => {
    expect(parseCount(" 42 ")).toBe(42);
    expect(parseCount("0")).toBe(0);
  });

  it.each(["", "-1", "1.5", "1,000", "abc"])("rejects %j", (raw) => {
    expect(() => parseCount(raw)).toThrow(DataError);
  });
});

describe("optional", () => {
  it("turns blanks into null", () => {
    expect(optional("  ")).toBeNull();
    expect(optional(undefined)).toBeNull();
    expect(optional(" LS1 1AA ")).toBe("LS1 1AA");
  });
});
