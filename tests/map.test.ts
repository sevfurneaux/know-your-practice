import { describe, expect, it } from "vitest";
import { getManifest, getMap, getPeriod } from "@/lib/data/load";

describe("background map", () => {
  const map = getMap();
  const latest = getPeriod();

  it("is built from the latest month", () => {
    expect(map.reportingPeriod).toBe(getManifest().latestPeriod);
  });

  it("places every practice in the latest month, once", () => {
    const codes = map.practices.map((p) => p.odsCode).sort();
    expect(codes).toEqual(latest.practices.map((p) => p.odsCode).sort());
  });

  it("outlines each area", () => {
    expect(map.areas.map((a) => a.slug)).toEqual(latest.areas.map((a) => a.slug));
  });

  it("keeps every practice inside the map", () => {
    for (const p of map.practices) {
      expect(p.x).toBeGreaterThan(0);
      expect(p.x).toBeLessThan(map.width);
      expect(p.y).toBeGreaterThan(0);
      expect(p.y).toBeLessThan(map.height);
    }
  });

  it("credits both sources under the Open Government Licence", () => {
    expect(map.sources.map((s) => s.publisher)).toEqual([
      "Ordnance Survey",
      "Office for National Statistics",
    ]);
    for (const s of map.sources) expect(s.attribution).toMatch(/Crown copyright/);
  });
});
