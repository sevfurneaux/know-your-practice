import {
  HCP_TYPES,
  INTERVALS,
  MODES,
  STATUSES,
  type AppointmentBreakdown,
  type Coverage,
  type Spread,
} from "@/lib/data/schemas";

function zeros<T extends readonly string[]>(keys: T): Record<T[number], number> {
  return Object.fromEntries(keys.map((k) => [k, 0])) as Record<T[number], number>;
}

export function emptyBreakdown(): AppointmentBreakdown {
  return {
    appointments: 0,
    intervals: zeros(INTERVALS),
    modes: zeros(MODES),
    statuses: zeros(STATUSES),
    hcpTypes: zeros(HCP_TYPES),
  };
}

export interface Observation {
  count: number;
  interval: (typeof INTERVALS)[number];
  mode: (typeof MODES)[number];
  status: (typeof STATUSES)[number];
  hcpType: (typeof HCP_TYPES)[number];
}

/**
 * Adds one source row. Each row is one combination of interval, mode, status
 * and staff type, so a row's count belongs once to each breakdown: every
 * breakdown therefore sums to the same total, with no double counting.
 */
export function addObservation(target: AppointmentBreakdown, o: Observation): void {
  target.appointments += o.count;
  target.intervals[o.interval] += o.count;
  target.modes[o.mode] += o.count;
  target.statuses[o.status] += o.count;
  target.hcpTypes[o.hcpType] += o.count;
}

/** Adds one breakdown into another (for area and national totals). */
export function addBreakdown(target: AppointmentBreakdown, source: AppointmentBreakdown): void {
  target.appointments += source.appointments;
  for (const k of INTERVALS) target.intervals[k] += source.intervals[k];
  for (const k of MODES) target.modes[k] += source.modes[k];
  for (const k of STATUSES) target.statuses[k] += source.statuses[k];
  for (const k of HCP_TYPES) target.hcpTypes[k] += source.hcpTypes[k];
}

/**
 * Appointments per 1,000 registered patients, unrounded. Returns null for a
 * missing or zero denominator rather than dividing by it.
 */
export function per1000(appointments: number, patients: number | null | undefined): number | null {
  if (patients === null || patients === undefined || patients <= 0) return null;
  if (!Number.isFinite(appointments) || appointments < 0) return null;
  return (appointments / patients) * 1000;
}

/** Linear-interpolation quantile (the same method as Excel's QUARTILE.INC). */
export function quantile(sorted: number[], q: number): number {
  if (sorted.length === 0) throw new RangeError("quantile of an empty list");
  const position = (sorted.length - 1) * q;
  const lower = Math.floor(position);
  const upper = Math.ceil(position);
  return sorted[lower] + (sorted[upper] - sorted[lower]) * (position - lower);
}

export function spread(values: number[]): Spread | null {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  return {
    practices: sorted.length,
    min: sorted[0],
    lowerQuartile: quantile(sorted, 0.25),
    median: quantile(sorted, 0.5),
    upperQuartile: quantile(sorted, 0.75),
    max: sorted[sorted.length - 1],
  };
}

export function coverage(
  practicesExpected: number,
  practicesIncluded: number,
  patientsExpected: number,
  patientsIncluded: number,
): Coverage {
  return {
    practicesExpected,
    practicesIncluded,
    practiceCoverage: practicesExpected ? practicesIncluded / practicesExpected : 0,
    patientsExpected,
    patientsIncluded,
    patientCoverage: patientsExpected ? patientsIncluded / patientsExpected : 0,
  };
}
