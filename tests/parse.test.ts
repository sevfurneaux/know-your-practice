import { Readable } from "node:stream";
import { describe, expect, it } from "vitest";
import { DataError } from "@/pipeline/normalise";
import { readCsv, withZip, type Row } from "@/pipeline/parse";
import { AppointmentRow, validateRow } from "@/pipeline/schemas";

async function rows(csv: string | Buffer, required: string[] = []): Promise<Row[]> {
  const out: Row[] = [];
  for await (const row of readCsv(Readable.from([csv]), { required, label: "test.csv" }))
    out.push(row);
  return out;
}

describe("readCsv", () => {
  it("reads rows keyed by header", async () => {
    expect(await rows("A,B\n1,2\n3,4\n")).toEqual([
      { A: "1", B: "2" },
      { A: "3", B: "4" },
    ]);
  });

  it("strips a UTF-8 byte order mark from the first header", async () => {
    const csv = Buffer.concat([Buffer.from([0xef, 0xbb, 0xbf]), Buffer.from("CODE,N\nA00001,5\n")]);
    expect(await rows(csv, ["CODE"])).toEqual([{ CODE: "A00001", N: "5" }]);
  });

  it("handles quoted fields with commas and quotes", async () => {
    expect(await rows('NAME,N\n"SMITH, JONES ""AND"" PARTNERS",1\n')).toEqual([
      { NAME: 'SMITH, JONES "AND" PARTNERS', N: "1" },
    ]);
  });

  it("keeps empty fields as empty strings and skips blank lines", async () => {
    expect(await rows("A,B\n1,\n\n")).toEqual([{ A: "1", B: "" }]);
  });

  it("fails when a required column is missing", async () => {
    await expect(rows("A,B\n1,2\n", ["A", "C"])).rejects.toThrow(/missing column\(s\) C/);
  });

  it("fails on a row with the wrong number of fields", async () => {
    await expect(rows("A,B\n1,2,3\n")).rejects.toThrow(DataError);
  });

  it("fails on an unclosed quote", async () => {
    await expect(rows('A,B\n"1,2\n')).rejects.toThrow(DataError);
  });
});

describe("withZip", () => {
  it("lists every CSV in a ZIP with several files", async () => {
    const names = await withZip(
      "data/fixtures/appointments/FIXTURE_Practice_Level_Crosstab_Sep_26.zip",
      async (entries) => entries.map((e) => e.name).sort(),
    );
    expect(names).toEqual([
      "FIXTURE_Crosstab_Aug_26.csv",
      "FIXTURE_Crosstab_North_Sep_26.csv",
      "FIXTURE_Crosstab_South_Sep_26.csv",
      "Mapping.csv",
    ]);
  });

  it("fails clearly on a file that isn't a ZIP", async () => {
    await expect(withZip("data/fixtures/README.md", async () => null)).rejects.toThrow(
      /Could not open ZIP/,
    );
  });
});

describe("AppointmentRow", () => {
  const valid = {
    APPOINTMENT_MONTH_START_DATE: "01SEP2026",
    GP_CODE: " a00001",
    GP_NAME: "FIXTURE PRACTICE",
    PCN_CODE: "",
    PCN_NAME: "",
    SUB_ICB_LOCATION_CODE: "15F",
    HCP_TYPE: "GP",
    APPT_MODE: "Telephone",
    TIME_BETWEEN_BOOK_AND_APPT: "15  to 21 Days",
    COUNT_OF_APPOINTMENTS: "7",
    APPT_STATUS: "DNA",
  };

  it("normalises a valid row", () => {
    const row = validateRow(AppointmentRow, valid, "row 2");
    expect(row.GP_CODE).toBe("A00001");
    expect(row.PCN_CODE).toBeNull();
    expect(row.TIME_BETWEEN_BOOK_AND_APPT).toBe("15 to 21 Days");
    expect(row.COUNT_OF_APPOINTMENTS).toBe(7);
  });

  it("names the row and field when validation fails", () => {
    expect(() =>
      validateRow(AppointmentRow, { ...valid, COUNT_OF_APPOINTMENTS: "7.5" }, "file.csv, row 9"),
    ).toThrow(/file\.csv, row 9: COUNT_OF_APPOINTMENTS: Invalid appointment count/);
  });
});
