/**
 * Runs the readers and assembly on the FIXTURE files in data/fixtures.
 * Expected values are worked out by hand from those files.
 */
import { beforeAll, describe, expect, it } from "vitest";
import { buildArea, buildEngland, buildPractices, matchPractices } from "@/pipeline/assemble";
import {
  readAppointments,
  readNationalTotal,
  readPatients,
  type AppointmentsResult,
  type PatientsResult,
} from "@/pipeline/read";
import { AREAS } from "@/pipeline/sources";

const F = "data/fixtures";
let appts: AppointmentsResult;
let pats: PatientsResult;

beforeAll(async () => {
  appts = await readAppointments(
    `${F}/appointments/FIXTURE_Practice_Level_Crosstab_Sep_26.zip`,
    "01SEP2026",
  );
  pats = await readPatients(
    `${F}/patients/FIXTURE_gp-reg-pat-prac-all.zip`,
    `${F}/patients/FIXTURE_gp-reg-pat-prac-map.zip`,
    "2026-09-01",
  );
});

describe("readAppointments", () => {
  it("uses every file for the month and skips other months and the mapping file", () => {
    expect(appts.entriesUsed.map((e) => [e.name, e.rows]).sort()).toEqual([
      ["FIXTURE_Crosstab_North_Sep_26.csv", 3],
      ["FIXTURE_Crosstab_South_Sep_26.csv", 2],
    ]);
    expect(appts.entriesSkipped).toEqual([
      { name: "FIXTURE_Crosstab_Aug_26.csv", month: "01AUG2026" },
    ]);
  });

  it("totals each practice across rows, with normalised codes and labels", () => {
    const one = appts.practices.get("A00001")!;
    expect(one.name).toBe("FIXTURE PRACTICE ONE, LEEDS");
    expect(one.appointments).toBe(90);
    expect(one.intervals["8 to 14 Days"]).toBe(30);
    expect(one.statuses.DNA).toBe(30);
    expect(appts.practices.get("A00002")!.appointments).toBe(10);
    expect([...appts.practices.keys()].sort()).toEqual(["A00001", "A00002", "B00001", "C00001"]);
  });

  it("fails when no file holds the month", async () => {
    await expect(
      readAppointments(`${F}/appointments/FIXTURE_Practice_Level_Crosstab_Sep_26.zip`, "01OCT2026"),
    ).rejects.toThrow(/No CSV .* contains 01OCT2026/);
  });
});

describe("readPatients", () => {
  it("reads totals and adds names from the mapping file", () => {
    expect(pats.practices.size).toBe(5);
    expect(pats.practices.get("A00001")).toMatchObject({
      registeredPatients: 1000,
      name: "FIXTURE PRACTICE ONE",
      subIcbCode: "15F",
      postcode: "LS1 1AA",
    });
    expect(pats.practices.get("A00002")!.name).toBeNull();
  });

  it("fails when the snapshot date doesn't match", async () => {
    await expect(
      readPatients(
        `${F}/patients/FIXTURE_gp-reg-pat-prac-all.zip`,
        `${F}/patients/FIXTURE_gp-reg-pat-prac-map.zip`,
        "2026-10-01",
      ),
    ).rejects.toThrow(/extract date 2026-09-01, expected 2026-10-01/);
  });
});

describe("readNationalTotal", () => {
  it("sums only the requested month", async () => {
    expect(
      await readNationalTotal(`${F}/appointments/FIXTURE_National_Overview.csv`, "SEP2026"),
    ).toBe(205);
    expect(
      await readNationalTotal(`${F}/appointments/FIXTURE_National_Overview.csv`, "OCT2026"),
    ).toBeNull();
  });
});

describe("matching", () => {
  it("reports matches, unmatched practices in both directions and missing denominators", () => {
    expect(
      matchPractices(appts.practices, pats.practices, ["B00001", "B00001"], "2026-09"),
    ).toEqual({
      reportingPeriod: "2026-09",
      scope: "England",
      matched: 4,
      appointmentsOnly: [],
      patientsOnly: ["B00002"],
      duplicatePatientRows: ["B00001"],
      missingDenominator: ["A00002"],
      subIcbDisagreements: [],
    });
  });

  it("reports practices only in the appointments data, and Sub-ICB disagreements", () => {
    const patients = new Map(pats.practices);
    patients.delete("C00001");
    patients.set("B00001", { ...patients.get("B00001")!, subIcbCode: "15F" });
    const report = matchPractices(appts.practices, patients, [], "2026-09");
    expect(report.appointmentsOnly).toEqual(["C00001"]);
    expect(report.subIcbDisagreements).toEqual([
      { odsCode: "B00001", appointments: "36J", patients: "15F" },
    ]);
  });
});

describe("areas", () => {
  it("calculates Leeds from included practices only, with coverage", () => {
    const leeds = buildArea(AREAS[0], appts.practices, pats.practices, "2026-09");
    expect(leeds.appointments).toBe(100);
    expect(leeds.appointmentsIncluded).toBe(90);
    expect(leeds.registeredPatientsIncluded).toBe(1000);
    expect(leeds.appointmentsPer1000).toBe(90);
    expect(leeds.coverage).toEqual({
      practicesExpected: 2,
      practicesIncluded: 1,
      practiceCoverage: 0.5,
      patientsExpected: 1000,
      patientsIncluded: 1000,
      patientCoverage: 1,
    });
  });

  it("counts a registered practice with no appointment data against patient coverage", () => {
    const bradford = buildArea(AREAS[1], appts.practices, pats.practices, "2026-09");
    expect(bradford.appointmentsPer1000).toBe(10);
    expect(bradford.coverage.patientsExpected).toBe(750);
    expect(bradford.coverage.patientCoverage).toBeCloseTo(2 / 3);
  });

  it("calculates England across every practice", () => {
    const england = buildEngland(appts.practices, pats.practices, "2026-09");
    expect(england.appointments).toBe(205);
    expect(england.appointmentsIncluded).toBe(195);
    expect(england.appointmentsPer1000).toBeCloseTo((195 / 3500) * 1000);
    expect(england.coverage.practicesExpected).toBe(5);
  });
});

describe("not comparable practices", () => {
  const flagA00001 = (code: string) =>
    code === "A00001" ? (["student-list"] as const).slice() : [];

  it("leaves them out of the spread but keeps them in the area totals", () => {
    const leeds = buildArea(AREAS[0], appts.practices, pats.practices, "2026-09", flagA00001);
    expect(leeds.appointments).toBe(100);
    expect(leeds.appointmentsPer1000).toBe(90);
    expect(leeds.practiceSpread).toBeNull();
    expect(leeds.practicesNotComparable).toBe(1);
  });

  it("flags them on the practice record", () => {
    const list = buildPractices(appts.practices, pats.practices, AREAS, flagA00001);
    expect(list.find((p) => p.odsCode === "A00001")!.notComparable).toEqual(["student-list"]);
    expect(list.find((p) => p.odsCode === "B00001")!.notComparable).toEqual([]);
  });
});

describe("practices", () => {
  it("lists every practice in the areas with a data status, and none from elsewhere", () => {
    const list = buildPractices(appts.practices, pats.practices, AREAS);
    expect(list.map((p) => [p.odsCode, p.area, p.dataStatus, p.appointmentsPer1000])).toEqual([
      ["A00001", "leeds", "complete", 90],
      ["A00002", "leeds", "no-patient-count", null],
      ["B00001", "bradford-district-and-craven", "complete", 10],
      ["B00002", "bradford-district-and-craven", "no-appointment-data", null],
    ]);
    expect(list.find((p) => p.odsCode === "A00002")!.name).toBe("FIXTURE PRACTICE TWO");
  });
});
