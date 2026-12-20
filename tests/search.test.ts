import { describe, expect, it } from "vitest";
import { getSearchIndex } from "@/lib/data/load";
import {
  looksLikePostcode,
  noResultsMessage,
  searchPractices,
  type SearchEntry,
} from "@/lib/data/search";

const index: SearchEntry[] = [
  {
    odsCode: "B86005",
    name: "Dr N Dumphy & Partners",
    postcode: "LS11 5HT",
    areaName: "Leeds",
    current: true,
  },
  {
    odsCode: "B86110",
    name: "Leeds Student Medical Practice",
    postcode: "LS2 9AE",
    areaName: "Leeds",
    current: true,
  },
  {
    odsCode: "B83062",
    name: "Ashcroft Surgery",
    postcode: "BD10 0JE",
    areaName: "Bradford District and Craven",
    current: true,
  },
  {
    odsCode: "B86623",
    name: "Ashton View Medical CTR",
    postcode: "LS8 5BS",
    areaName: "Leeds",
    current: false,
  },
];

const codes = (q: string) => searchPractices(index, q).map((r) => r.entry.odsCode);

describe("searchPractices", () => {
  it("finds a practice by exact ODS code, ignoring case", () => {
    expect(codes("b86005")).toEqual(["B86005"]);
  });

  it("matches a postcode district exactly, not as a prefix", () => {
    expect(codes("LS1")).toEqual([]);
    expect(codes("ls11")).toEqual(["B86005"]);
  });

  it("matches a full postcode with or without the space", () => {
    expect(codes("LS2 9AE")).toEqual(["B86110"]);
    expect(codes("ls29ae")).toEqual(["B86110"]);
  });

  it("matches every word of a name in any order", () => {
    expect(codes("medical leeds")).toEqual(["B86110"]);
    expect(codes("ash")).toEqual(["B83062", "B86623"]);
  });

  it("ranks practices that have closed below current ones", () => {
    const ash = searchPractices(index, "ash");
    expect(ash[0].score).toBeGreaterThan(ash[1].score);
  });

  it("ignores very short queries", () => {
    expect(codes("a")).toEqual([]);
  });
});

describe("noResultsMessage", () => {
  it("explains coverage for a postcode outside the areas", () => {
    expect(looksLikePostcode("YO1 7HH")).toBe(true);
    expect(noResultsMessage("YO1 7HH")).toMatch(/only covers West Yorkshire/);
    expect(noResultsMessage("HX1 9ZZ")).toMatch(/No practice in West Yorkshire/);
  });

  it("suggests other searches for an unknown covered postcode or name", () => {
    expect(noResultsMessage("LS99 9ZZ")).toMatch(/No practice in West Yorkshire/);
    expect(noResultsMessage("zzzz")).toMatch(/^No practices match/);
  });
});

describe("real search index", () => {
  const real = getSearchIndex();

  it("includes every practice once, with readable names", () => {
    expect(new Set(real.map((e) => e.odsCode)).size).toBe(real.length);
    expect(real.find((e) => e.odsCode === "B86110")?.name).toBe("Leeds Student Medical Practice");
  });

  it("finds Leeds practices by postcode district", () => {
    const results = searchPractices(real, "LS6");
    expect(results.length).toBeGreaterThan(0);
    expect(results.every((r) => r.entry.postcode?.startsWith("LS6 "))).toBe(true);
  });
});

describe("searchPractices without a limit", () => {
  it("returns every match for the results page", () => {
    const real = getSearchIndex();
    const all = searchPractices(real, "medical", Infinity);
    expect(all.length).toBeGreaterThan(10);
    expect(searchPractices(real, "medical")).toHaveLength(10);
  });
});
