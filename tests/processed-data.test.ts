/**
 * Checks the committed processed data for September 2026 against figures
 * counted independently from the real NHS files (docs/data-notes.md) and
 * NHS England's published national total.
 */
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { z } from "zod";
import {
  AreaComparison,
  AreaMetrics,
  EnglandMetrics,
  MatchingReport,
  PeriodManifest,
  PracticeMetrics,
} from "@/lib/data/schemas";

const dir = "data/processed/2026-09";
const load = <T extends z.ZodType>(name: string, schema: T) =>
  schema.parse(JSON.parse(readFileSync(`${dir}/${name}`, "utf8")));

const england = load("england.json", EnglandMetrics);
const areas = load("areas.json", z.array(AreaMetrics));
const practices = load("practices.json", z.array(PracticeMetrics));
const matching = load("matching-report.json", MatchingReport);
const manifest = load("manifest.json", PeriodManifest);
const comparisons = load("comparisons.json", z.array(AreaComparison));

describe("September 2026 processed data", () => {
  it("matches NHS England's published national total", () => {
    expect(england.appointments).toBe(34_134_084);
    expect(manifest.checks.every((c) => c.passed)).toBe(true);
  });

  it("has the expected England coverage and matching", () => {
    expect(england.coverage.practicesIncluded).toBe(6_100);
    expect(england.coverage.patientsExpected).toBe(63_119_653);
    expect(matching.matched).toBe(6_100);
    expect(matching.appointmentsOnly).toHaveLength(0);
    expect(matching.patientsOnly).toHaveLength(28);
  });

  it("has the expected Leeds and Bradford totals", () => {
    const [leeds, bradford] = areas;
    expect([leeds.subIcbCode, leeds.appointments, leeds.registeredPatientsIncluded]).toEqual([
      "15F",
      479_391,
      926_264,
    ]);
    expect([
      bradford.subIcbCode,
      bradford.appointments,
      bradford.registeredPatientsIncluded,
    ]).toEqual(["36J", 494_344, 661_514]);
    expect(Math.round(leeds.appointmentsPer1000!)).toBe(518);
    expect(Math.round(bradford.appointmentsPer1000!)).toBe(747);
  });

  it("flags the three student practices and leaves them out of the spread", () => {
    const students = practices
      .filter((p) => p.notComparable.includes("student-list"))
      .map((p) => p.odsCode);
    expect(students.sort()).toEqual(["B83051", "B85062", "B86110"]);
    const [leeds, bradford] = areas;
    expect([leeds.practicesNotComparable, leeds.practiceSpread!.practices]).toEqual([1, 83]);
    expect([bradford.practicesNotComparable, bradford.practiceSpread!.practices]).toEqual([1, 54]);
    expect(Math.round(leeds.practiceSpread!.min)).toBe(202);
  });

  it("compares every pair of the five areas", () => {
    expect(comparisons).toHaveLength(10);
  });

  it("describes the overlap between Leeds and Bradford from the data", () => {
    expect(
      comparisons.filter(
        (c) => c.areas[0] === "leeds" && c.areas[1] === "bradford-district-and-craven",
      ),
    ).toEqual([
      {
        reportingPeriod: "2026-09",
        areas: ["leeds", "bradford-district-and-craven"],
        fullRangesOverlap: true,
        middleHalvesOverlap: false,
        aboveOtherMedian: [
          { area: "leeds", practices: 12, of: 83 },
          { area: "bradford-district-and-craven", practices: 49, of: 54 },
        ],
      },
    ]);
  });

  it("lists every practice in each area", () => {
    const count = (area: string) => practices.filter((p) => p.area === area).length;
    expect(count("leeds")).toBe(84);
    expect(count("bradford-district-and-craven")).toBe(55);
    expect(count("calderdale")).toBe(20);
    expect(count("kirklees")).toBe(65);
    expect(count("wakefield")).toBe(34);
  });

  it("records where every file came from", () => {
    const loaded = manifest.sources.filter((s) => s.status === "loaded");
    expect(loaded.map((s) => s.id)).toEqual(["appointments", "patients"]);
    for (const file of loaded.flatMap((s) => s.files)) {
      expect(file.url).toMatch(/^https:\/\/files\.digital\.nhs\.uk\//);
      expect(file.sha256).toMatch(/^[0-9a-f]{64}$/);
    }
  });
});
