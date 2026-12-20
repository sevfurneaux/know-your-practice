/**
 * Checks the committed processed data for September 2026 against figures
 * counted independently from the real NHS files (docs/data-notes.md) and
 * NHS England's published national total.
 */
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { z } from "zod";
import {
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

  it("lists every practice in both areas", () => {
    expect(practices.filter((p) => p.area === "leeds")).toHaveLength(84);
    expect(practices.filter((p) => p.area === "bradford-district-and-craven")).toHaveLength(55);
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
