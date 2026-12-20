/**
 * Output schemas: the shape of the processed JSON in `data/processed/`.
 *
 * Shared by the pipeline (which writes and validates these files) and the
 * site (which reads them). These are Access Atlas shapes, not NHS rows.
 */
import { z } from "zod";

export const PERIOD_PATTERN = /^\d{4}-(0[1-9]|1[0-2])$/;
export const Period = z.string().regex(PERIOD_PATTERN, "Expected a period like 2026-09");

/** Booking-to-appointment intervals, in NHS England's own categories and order. */
export const INTERVALS = [
  "Same Day",
  "1 Day",
  "2 to 7 Days",
  "8 to 14 Days",
  "15 to 21 Days",
  "22 to 28 Days",
  "More than 28 Days",
  "Unknown / Data Issue",
] as const;

/** Appointment modes, exactly as the source labels them. */
export const MODES = [
  "Face-to-Face",
  "Telephone",
  "Video Conference/Online",
  "Home Visit",
  "Unknown",
] as const;

export const STATUSES = ["Attended", "DNA", "Unknown"] as const;

export const HCP_TYPES = ["GP", "Other Practice staff", "Unknown"] as const;

const count = z.number().int().nonnegative();

function countsOf<T extends readonly [string, ...string[]]>(keys: T) {
  return z.object(
    Object.fromEntries(keys.map((k) => [k, count])) as Record<T[number], typeof count>,
  );
}

export const IntervalCounts = countsOf(INTERVALS);
export const ModeCounts = countsOf(MODES);
export const StatusCounts = countsOf(STATUSES);
export const HcpTypeCounts = countsOf(HCP_TYPES);

/**
 * Appointment breakdowns. Every breakdown sums to `appointments`, so each
 * category's share uses the same denominator.
 */
export const AppointmentBreakdown = z.object({
  appointments: count,
  intervals: IntervalCounts,
  modes: ModeCounts,
  statuses: StatusCounts,
  hcpTypes: HcpTypeCounts,
});
export type AppointmentBreakdown = z.infer<typeof AppointmentBreakdown>;

export const PracticeMetrics = AppointmentBreakdown.extend({
  odsCode: z.string(),
  name: z.string(),
  postcode: z.string().nullable(),
  pcnCode: z.string().nullable(),
  pcnName: z.string().nullable(),
  subIcbCode: z.string(),
  area: z.string(),
  /** Null when the practice has no usable registered-patient count. */
  registeredPatients: count.nullable(),
  /** Unrounded. Null when there is no usable denominator. */
  appointmentsPer1000: z.number().nonnegative().nullable(),
  dataStatus: z.enum(["complete", "no-patient-count", "no-appointment-data"]),
});
export type PracticeMetrics = z.infer<typeof PracticeMetrics>;

export const Spread = z.object({
  practices: count,
  min: z.number(),
  lowerQuartile: z.number(),
  median: z.number(),
  upperQuartile: z.number(),
  max: z.number(),
});
export type Spread = z.infer<typeof Spread>;

export const Coverage = z.object({
  practicesExpected: count,
  practicesIncluded: count,
  practiceCoverage: z.number().min(0).max(1),
  patientsExpected: count,
  patientsIncluded: count,
  patientCoverage: z.number().min(0).max(1),
});
export type Coverage = z.infer<typeof Coverage>;

export const AreaMetrics = AppointmentBreakdown.extend({
  slug: z.string(),
  name: z.string(),
  description: z.string(),
  subIcbCode: z.string(),
  reportingPeriod: Period,
  /** Appointments at included practices only (those with a patient count). */
  appointmentsIncluded: count,
  registeredPatientsIncluded: count,
  /** Unrounded. Uses included practices only, so numerator and denominator match. */
  appointmentsPer1000: z.number().nonnegative().nullable(),
  practiceSpread: Spread.nullable(),
  coverage: Coverage,
});
export type AreaMetrics = z.infer<typeof AreaMetrics>;

export const EnglandMetrics = AreaMetrics.omit({
  slug: true,
  subIcbCode: true,
  practiceSpread: true,
});
export type EnglandMetrics = z.infer<typeof EnglandMetrics>;

export const MatchingReport = z.object({
  reportingPeriod: Period,
  scope: z.string(),
  matched: count,
  appointmentsOnly: z.array(z.string()),
  patientsOnly: z.array(z.string()),
  duplicatePatientRows: z.array(z.string()),
  missingDenominator: z.array(z.string()),
  subIcbDisagreements: z.array(
    z.object({ odsCode: z.string(), appointments: z.string(), patients: z.string() }),
  ),
});
export type MatchingReport = z.infer<typeof MatchingReport>;

export const SourceFile = z.object({
  name: z.string(),
  url: z.url(),
  retrievedAt: z.iso.datetime(),
  contentType: z.string(),
  bytes: count,
  sha256: z.string().regex(/^[0-9a-f]{64}$/),
  entriesUsed: z.array(z.object({ name: z.string(), bytes: count, rows: count })),
});
export type SourceFile = z.infer<typeof SourceFile>;

export const SourceStatus = z.object({
  id: z.string(),
  title: z.string(),
  publisher: z.string(),
  publicationUrl: z.url(),
  status: z.enum(["loaded", "unavailable", "not-used"]),
  reason: z.string().nullable(),
  files: z.array(SourceFile),
  limitations: z.array(z.string()),
});
export type SourceStatus = z.infer<typeof SourceStatus>;

export const Check = z.object({
  name: z.string(),
  passed: z.boolean(),
  detail: z.string(),
});
export type Check = z.infer<typeof Check>;

export const PeriodManifest = z.object({
  reportingPeriod: Period,
  patientSnapshotDate: z.iso.date(),
  builtAt: z.iso.datetime(),
  pipelineSeconds: z.number().nonnegative(),
  sources: z.array(SourceStatus),
  checks: z.array(Check),
  files: z.array(z.string()),
});
export type PeriodManifest = z.infer<typeof PeriodManifest>;

export const Manifest = z.object({
  latestPeriod: Period,
  periods: z.array(Period),
});
export type Manifest = z.infer<typeof Manifest>;
