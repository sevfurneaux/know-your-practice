/**
 * Source registry: where each NHS England publication lives, which files we
 * use, and how their real columns map to Access Atlas's model.
 *
 * Checked against the real September 2026 files: see docs/data-notes.md.
 */

const MONTHS = [
  "january",
  "february",
  "march",
  "april",
  "may",
  "june",
  "july",
  "august",
  "september",
  "october",
  "november",
  "december",
] as const;

/** "2026-09" → "september-2026", the slug NHS England uses for publication pages. */
export function publicationSlug(period: string): string {
  const [year, month] = period.split("-").map(Number);
  return `${MONTHS[month - 1]}-${year}`;
}

/** "2026-09" → "01SEP2026", the date format in the appointments files. */
export function appointmentMonthLabel(period: string): string {
  const [year, month] = period.split("-").map(Number);
  return `01${MONTHS[month - 1].slice(0, 3).toUpperCase()}${year}`;
}

/** "2026-09" → "SEP2026", the month format in National_Overview.csv. */
export function nationalMonthLabel(period: string): string {
  return appointmentMonthLabel(period).slice(2);
}

/** "2026-09" → "2026-09-01": registered patients are a snapshot on the 1st of the month. */
export function patientSnapshotDate(period: string): string {
  return `${period}-01`;
}

const BASE = "https://digital.nhs.uk/data-and-information/publications/statistical";

export interface FileSpec {
  /** Stable key used in the code. */
  key: string;
  /**
   * Matches the file name in the link on the publication page. The extension
   * (.zip or .csv) decides how the file is checked and read.
   */
  pattern: RegExp;
}

export interface SourceSpec {
  id: string;
  title: string;
  publisher: string;
  indexUrl: string;
  publicationUrl: (period: string) => string;
  files: FileSpec[];
  limitations: string[];
}

export const APPOINTMENTS: SourceSpec = {
  id: "appointments",
  title: "Appointments in General Practice",
  publisher: "NHS England",
  indexUrl: `${BASE}/appointments-in-general-practice`,
  publicationUrl: (period) => `${BASE}/appointments-in-general-practice/${publicationSlug(period)}`,
  files: [
    {
      key: "practiceLevel",
      pattern: /\/Practice_Level_Crosstab_[A-Za-z]{3}_\d{2}\.zip$/,
    },
    { key: "nationalOverview", pattern: /\/National_Overview\.csv$/ },
  ],
  limitations: [
    "Counts appointments recorded in GP practice systems. Recording practice varies between practices.",
    "Includes appointments with all practice staff, not only GPs.",
    "Shows recorded activity. It does not measure appointment availability or unmet demand.",
  ],
};

export const PATIENTS: SourceSpec = {
  id: "patients",
  title: "Patients Registered at a GP Practice",
  publisher: "NHS England",
  indexUrl: `${BASE}/patients-registered-at-a-gp-practice`,
  publicationUrl: (period) =>
    `${BASE}/patients-registered-at-a-gp-practice/${publicationSlug(period)}`,
  files: [
    // Some months publish plain CSVs instead of ZIPs, and the mapping file
    // sometimes has a version suffix (gp-reg-pat-prac-map_V3.csv, April 2026).
    { key: "totals", pattern: /\/gp-reg-pat-prac-all\.(zip|csv)$/ },
    { key: "mapping", pattern: /\/gp-reg-pat-prac-map(_V\d+)?\.(zip|csv)$/ },
  ],
  limitations: [
    "Registered lists can include people who have moved away or died and not yet been removed.",
  ],
};

export const ODS = {
  id: "ods",
  title: "Organisation Data Service (ODS)",
  publisher: "NHS England",
  publicationUrl: "https://digital.nhs.uk/developer/api-catalogue/organisation-data-service-fhir",
  reason:
    "Not used yet. Practice names, postcodes and Sub-ICB codes come from the registered-patients mapping file. Practice open or closed status will be added from ODS later.",
};

/**
 * Real column names. The pipeline checks each file's header against these and
 * fails if any are missing.
 */
export const COLUMNS = {
  appointments: [
    "APPOINTMENT_MONTH_START_DATE",
    "GP_CODE",
    "GP_NAME",
    "SUPPLIER",
    "PCN_CODE",
    "PCN_NAME",
    "SUB_ICB_LOCATION_CODE",
    "SUB_ICB_LOCATION_NAME",
    "HCP_TYPE",
    "APPT_MODE",
    "NATIONAL_CATEGORY",
    "TIME_BETWEEN_BOOK_AND_APPT",
    "COUNT_OF_APPOINTMENTS",
    "APPT_STATUS",
  ],
  patientTotals: [
    "PUBLICATION",
    "EXTRACT_DATE",
    "TYPE",
    "SUB_ICB_LOCATION_CODE",
    "CODE",
    "POSTCODE",
    "SEX",
    "AGE",
    "NUMBER_OF_PATIENTS",
  ],
  patientMapping: [
    "PRACTICE_CODE",
    "PRACTICE_NAME",
    "PRACTICE_POSTCODE",
    "PCN_CODE",
    "PCN_NAME",
    "SUB_ICB_LOCATION_CODE",
  ],
  nationalOverview: ["APPOINTMENT_MONTH", "APPOINTMENTS"],
} as const;

/**
 * Areas shown on the site. The source files name Sub-ICB locations only as
 * "NHS West Yorkshire ICB - <code>", so the names here are maintained by hand.
 * Codes confirmed from practice postcodes (docs/data-notes.md): 15F LS,
 * 36J BD, 02T HX, X2C4Y HD and Dewsbury WF, 03R WF.
 */
export const AREAS = [
  {
    slug: "leeds",
    name: "Leeds",
    subIcbCode: "15F",
    description: "NHS West Yorkshire ICB, Leeds Sub-ICB location (15F).",
  },
  {
    slug: "bradford-district-and-craven",
    name: "Bradford District and Craven",
    subIcbCode: "36J",
    description:
      "NHS West Yorkshire ICB, Bradford District and Craven Sub-ICB location (36J). Includes Craven, in North Yorkshire.",
  },
  {
    slug: "calderdale",
    name: "Calderdale",
    subIcbCode: "02T",
    description: "NHS West Yorkshire ICB, Calderdale Sub-ICB location (02T).",
  },
  {
    slug: "kirklees",
    name: "Kirklees",
    subIcbCode: "X2C4Y",
    description:
      "NHS West Yorkshire ICB, Kirklees Sub-ICB location (X2C4Y). Includes Huddersfield and Dewsbury.",
  },
  {
    slug: "wakefield",
    name: "Wakefield",
    subIcbCode: "03R",
    description: "NHS West Yorkshire ICB, Wakefield Sub-ICB location (03R).",
  },
] as const;
