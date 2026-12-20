/** Readings appear only outside the middle half, and never for non-comparable practices. */
import { describe, expect, it } from "vitest";
import { practiceReadings } from "@/lib/data/reading";
import { emptyBreakdown } from "@/pipeline/metrics";
import type { PracticeMetrics } from "@/lib/data/schemas";
import { getPeriod } from "@/lib/data/load";

/** A practice with 100 appointments and the given counts. */
function practice(
  code: string,
  { sameDay = 40, ahead = 20, gp = 50, f2f = 60, dna = 4 } = {},
  notComparable: PracticeMetrics["notComparable"] = [],
): PracticeMetrics {
  const b = emptyBreakdown();
  b.appointments = 100;
  b.intervals["Same Day"] = sameDay;
  b.intervals["8 to 14 Days"] = ahead;
  b.intervals["2 to 7 Days"] = 100 - sameDay - ahead;
  b.hcpTypes.GP = gp;
  b.hcpTypes["Other Practice staff"] = 100 - gp;
  b.modes["Face-to-Face"] = f2f;
  b.modes.Telephone = 100 - f2f;
  b.statuses.DNA = dna;
  b.statuses.Attended = 100 - dna;
  return {
    ...b,
    odsCode: code,
    name: code,
    postcode: null,
    pcnCode: null,
    pcnName: null,
    subIcbCode: "99X",
    area: "test",
    registeredPatients: 1000,
    appointmentsPer1000: 100,
    dataStatus: "complete",
    notComparable,
  };
}

const typical = ["A1", "A2", "A3", "A4", "A5", "A6", "A7"].map((c) => practice(c));

describe("practiceReadings", () => {
  it("says nothing extra for a practice inside the middle half", () => {
    const p = practice("P0");
    expect(practiceReadings(p, [...typical, p], "Testshire")).toEqual([]);
  });

  it("explains a practice with many same-day appointments", () => {
    const p = practice("P1", { sameDay: 80, ahead: 5 });
    const r = practiceReadings(p, [...typical, p], "Testshire")!;
    expect(r.map((x) => x.measure)).toContain("sameDay");
    expect(r.find((x) => x.measure === "sameDay")!.fact).toBe(
      "80% of appointments here were same-day, booked and held on the same day. That's more than at three in four Testshire practices.",
    );
  });

  it("reads a high share with a GP", () => {
    const p = practice("P2", { gp: 90 });
    const r = practiceReadings(p, [...typical, p], "Testshire")!;
    expect(r).toEqual([
      expect.objectContaining({ measure: "gp", meaning: expect.stringContaining("say so") }),
    ]);
  });

  it("doesn't repeat itself when few are same day because many are booked ahead", () => {
    const p = practice("P3", { sameDay: 10, ahead: 60 });
    const measures = practiceReadings(p, [...typical, p], "Testshire")!.map((x) => x.measure);
    expect(measures).toContain("bookedAhead");
    expect(measures).not.toContain("sameDay");
  });

  it("gives no readings for a practice that isn't comparable", () => {
    const p = practice("P4", { sameDay: 90 }, ["student-list"]);
    expect(practiceReadings(p, [...typical, p], "Testshire")).toBeNull();
  });

  it("never uses words that judge quality", () => {
    const data = getPeriod();
    const all = data.areas.flatMap((area) => {
      const ps = data.practices.filter((p) => p.area === area.slug);
      return ps.flatMap((p) => practiceReadings(p, ps, area.name) ?? []);
    });
    expect(all.length).toBeGreaterThan(0);
    const text = all.map((r) => `${r.fact} ${r.meaning ?? ""}`).join(" ");
    expect(text).not.toMatch(/\b(better|worse|best|worst|good|bad|poor|excellent)\b/i);
  });
});
