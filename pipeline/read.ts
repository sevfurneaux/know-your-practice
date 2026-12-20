/**
 * Readers for each real source file. They stream rows, validate each one, and
 * return totals per practice. Nothing here calculates rates.
 */
import type { AppointmentBreakdown } from "@/lib/data/schemas";
import { emptyBreakdown, addObservation } from "./metrics";
import { DataError } from "./normalise";
import { readCsv, readCsvFile, withSingleCsv, withZip, type Row } from "./parse";
import {
  AppointmentRow,
  NationalOverviewRow,
  PatientMappingRow,
  PatientTotalRow,
  validateRow,
} from "./schemas";
import { COLUMNS } from "./sources";

export interface EntryUsed {
  name: string;
  bytes: number;
  rows: number;
}

export interface AppointmentPractice extends AppointmentBreakdown {
  odsCode: string;
  name: string;
  pcnCode: string | null;
  pcnName: string | null;
  subIcbCode: string;
}

export interface AppointmentsResult {
  practices: Map<string, AppointmentPractice>;
  entriesUsed: EntryUsed[];
  entriesSkipped: { name: string; month: string }[];
}

/**
 * Reads practice-level appointments for one month from the crosstab ZIP.
 *
 * The ZIP holds the month in one or more files plus reissued earlier months,
 * so each CSV is chosen by the month in its rows, not by its file name.
 */
export async function readAppointments(
  zipPath: string,
  monthLabel: string,
): Promise<AppointmentsResult> {
  return withZip(zipPath, async (entries) => {
    const practices = new Map<string, AppointmentPractice>();
    const entriesUsed: EntryUsed[] = [];
    const entriesSkipped: { name: string; month: string }[] = [];

    for (const entry of entries) {
      if (/mapping/i.test(entry.name)) continue;
      const input = await entry.open();
      let rows = 0;
      let skipped: string | null = null;

      for await (const raw of readCsv(input, {
        required: COLUMNS.appointments,
        label: entry.name,
      })) {
        const month = (raw.APPOINTMENT_MONTH_START_DATE ?? "").trim();
        if (rows === 0 && month !== monthLabel) {
          skipped = month;
          input.destroy();
          break;
        }
        rows++;
        const row = validateRow(AppointmentRow, raw, `${entry.name}, row ${rows + 1}`);
        if (row.APPOINTMENT_MONTH_START_DATE !== monthLabel) {
          throw new DataError(
            `${entry.name}, row ${rows + 1}: month ${row.APPOINTMENT_MONTH_START_DATE} in a file of ${monthLabel} rows`,
          );
        }
        let practice = practices.get(row.GP_CODE);
        if (!practice) {
          practice = {
            odsCode: row.GP_CODE,
            name: row.GP_NAME,
            pcnCode: row.PCN_CODE,
            pcnName: row.PCN_NAME,
            subIcbCode: row.SUB_ICB_LOCATION_CODE,
            ...emptyBreakdown(),
          };
          practices.set(row.GP_CODE, practice);
        } else if (practice.subIcbCode !== row.SUB_ICB_LOCATION_CODE) {
          throw new DataError(
            `${entry.name}, row ${rows + 1}: practice ${row.GP_CODE} is in Sub-ICB ${practice.subIcbCode} and ${row.SUB_ICB_LOCATION_CODE}`,
          );
        }
        addObservation(practice, {
          count: row.COUNT_OF_APPOINTMENTS,
          interval: row.TIME_BETWEEN_BOOK_AND_APPT,
          mode: row.APPT_MODE,
          status: row.APPT_STATUS,
          hcpType: row.HCP_TYPE,
        });
      }

      if (skipped !== null) entriesSkipped.push({ name: entry.name, month: skipped });
      else entriesUsed.push({ name: entry.name, bytes: entry.bytes, rows });
    }

    if (entriesUsed.length === 0) {
      throw new DataError(`No CSV in ${zipPath} contains ${monthLabel} appointments`);
    }
    return { practices, entriesUsed, entriesSkipped };
  });
}

export interface RegisteredPractice {
  odsCode: string;
  registeredPatients: number;
  subIcbCode: string;
  postcode: string | null;
  name: string | null;
  pcnCode: string | null;
  pcnName: string | null;
}

export interface PatientsResult {
  practices: Map<string, RegisteredPractice>;
  duplicates: string[];
  entriesUsed: { totals: EntryUsed; mapping: EntryUsed };
}

/** Reads registered-patient totals and practice details for one snapshot date. */
export async function readPatients(
  totalsFile: string,
  mappingFile: string,
  snapshotDate: string,
): Promise<PatientsResult> {
  const practices = new Map<string, RegisteredPractice>();
  const duplicates: string[] = [];

  const totals = await withSingleCsv(totalsFile, async (entry) => {
    let rows = 0;
    for await (const raw of readCsv(await entry.open(), {
      required: COLUMNS.patientTotals,
      label: entry.name,
    })) {
      rows++;
      const row = validateRow(PatientTotalRow, raw, `${entry.name}, row ${rows + 1}`);
      if (row.EXTRACT_DATE !== snapshotDate) {
        throw new DataError(
          `${entry.name}, row ${rows + 1}: extract date ${row.EXTRACT_DATE}, expected ${snapshotDate}`,
        );
      }
      if (practices.has(row.CODE)) {
        duplicates.push(row.CODE);
        continue;
      }
      practices.set(row.CODE, {
        odsCode: row.CODE,
        registeredPatients: row.NUMBER_OF_PATIENTS,
        subIcbCode: row.SUB_ICB_LOCATION_CODE,
        postcode: row.POSTCODE,
        name: null,
        pcnCode: null,
        pcnName: null,
      });
    }
    return { name: entry.name, bytes: entry.bytes, rows };
  });

  const mapping = await withSingleCsv(mappingFile, async (entry) => {
    let rows = 0;
    for await (const raw of readCsv(await entry.open(), {
      required: COLUMNS.patientMapping,
      label: entry.name,
    })) {
      rows++;
      const row = validateRow(PatientMappingRow, raw, `${entry.name}, row ${rows + 1}`);
      const practice = practices.get(row.PRACTICE_CODE);
      if (!practice) continue;
      practice.name = row.PRACTICE_NAME;
      practice.postcode ??= row.PRACTICE_POSTCODE;
      practice.pcnCode = row.PCN_CODE;
      practice.pcnName = row.PCN_NAME;
    }
    return { name: entry.name, bytes: entry.bytes, rows };
  });

  return { practices, duplicates, entriesUsed: { totals, mapping } };
}

/** NHS England's published national total for one month, from National_Overview.csv. */
export async function readNationalTotal(
  csvPath: string,
  monthLabel: string,
): Promise<number | null> {
  let total = 0;
  let found = false;
  for await (const raw of readCsvFile(csvPath, {
    required: COLUMNS.nationalOverview,
    label: "National_Overview.csv",
  })) {
    const row = validateRow(NationalOverviewRow, raw as Row, "National_Overview.csv");
    if (row.APPOINTMENT_MONTH === monthLabel) {
      total += row.APPOINTMENTS;
      found = true;
    }
  }
  return found ? total : null;
}
