/**
 * Output schemas: the shape of the processed JSON in `data/processed/`.
 *
 * Shared by the pipeline (which writes and validates these files) and the
 * site (which reads them). These are the site's own shapes, not NHS rows.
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

/**
 * Why a practice's rate isn't comparable with other practices. Flagged
 * practices are still shown and still count towards area totals, but are left
 * out of the spread of practice rates. See pipeline/comparability.ts.
 */
export const NOT_COMPARABLE_REASONS = ["student-list", "small-list"] as const;
export const NotComparableReason = z.enum(NOT_COMPARABLE_REASONS);
export type NotComparableReason = z.infer<typeof NotComparableReason>;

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
  /** Empty when the practice is comparable. */
  notComparable: z.array(NotComparableReason),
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
  /** Spread of practice rates, leaving out practices that aren't comparable. */
  practiceSpread: Spread.nullable(),
  /** Practices with a rate that were left out of the spread as not comparable. */
  practicesNotComparable: count,
  coverage: Coverage,
});
export type AreaMetrics = z.infer<typeof AreaMetrics>;

/**
 * England has no hand-maintained student list, so its spread leaves out only
 * practices flagged by rule (small lists).
 */
export const EnglandMetrics = AreaMetrics.omit({ slug: true, subIcbCode: true });
export type EnglandMetrics = z.infer<typeof EnglandMetrics>;

/**
 * How two areas' practice rates overlap, from comparable practices only. The
 * site turns these into a sentence, so it never assumes the answer.
 */
export const AreaComparison = z.object({
  reportingPeriod: Period,
  areas: z.tuple([z.string(), z.string()]),
  fullRangesOverlap: z.boolean(),
  middleHalvesOverlap: z.boolean(),
  /** For each area: how many of its comparable practices are above the other area's median. */
  aboveOtherMedian: z.tuple([
    z.object({ area: z.string(), practices: count, of: count }),
    z.object({ area: z.string(), practices: count, of: count }),
  ]),
});
export type AreaComparison = z.infer<typeof AreaComparison>;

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

/** Where a map source came from, for the Sources page. */
export const MapSource = z.object({
  name: z.string(),
  publisher: z.string(),
  url: z.url(),
  licence: z.string(),
  attribution: z.string(),
  retrievedAt: z.string(),
});
export type MapSource = z.infer<typeof MapSource>;

/**
 * The background map: area outlines and practice locations on the British
 * National Grid, in kilometres from the map's top-left corner (y runs down).
 */
export const MapData = z.object({
  width: z.number().positive(),
  height: z.number().positive(),
  reportingPeriod: z.string(),
  areas: z.array(z.object({ slug: z.string(), path: z.string().min(1) })),
  practices: z.array(z.object({ odsCode: z.string(), x: z.number(), y: z.number() })),
  sources: z.array(MapSource),
});
export type MapData = z.infer<typeof MapData>;
