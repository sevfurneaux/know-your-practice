/**
 * Matching and assembly: joins appointment totals to registered patients by
 * ODS code and builds the output records. Pure functions, no I/O.
 */
import type {
  AreaComparison,
  AreaMetrics,
  EnglandMetrics,
  MatchingReport,
  NotComparableReason,
  PracticeMetrics,
} from "@/lib/data/schemas";
import { notComparableReasons } from "./comparability";
import { addBreakdown, coverage, emptyBreakdown, per1000, spread } from "./metrics";
import type { AppointmentPractice, RegisteredPractice } from "./read";

/** Decides whether a practice's rate is comparable. Swappable in tests. */
export type Classify = (
  odsCode: string,
  registeredPatients: number | null,
) => NotComparableReason[];

export interface AreaDefinition {
  slug: string;
  name: string;
  subIcbCode: string;
  description: string;
}

export function matchPractices(
  appointments: Map<string, AppointmentPractice>,
  patients: Map<string, RegisteredPractice>,
  duplicatePatientRows: string[],
  reportingPeriod: string,
  scope = "England",
): MatchingReport {
  const appointmentsOnly: string[] = [];
  const missingDenominator: string[] = [];
  const subIcbDisagreements: MatchingReport["subIcbDisagreements"] = [];
  let matched = 0;

  for (const [code, practice] of appointments) {
    const registered = patients.get(code);
    if (!registered) {
      appointmentsOnly.push(code);
      continue;
    }
    matched++;
    if (registered.registeredPatients <= 0) missingDenominator.push(code);
    if (registered.subIcbCode !== practice.subIcbCode) {
      subIcbDisagreements.push({
        odsCode: code,
        appointments: practice.subIcbCode,
        patients: registered.subIcbCode,
      });
    }
  }
  const patientsOnly = [...patients.keys()].filter((code) => !appointments.has(code));

  return {
    reportingPeriod,
    scope,
    matched,
    appointmentsOnly: appointmentsOnly.sort(),
    patientsOnly: patientsOnly.sort(),
    duplicatePatientRows: [...new Set(duplicatePatientRows)].sort(),
    missingDenominator: missingDenominator.sort(),
    subIcbDisagreements,
  };
}

/** Every practice in the given Sub-ICBs, from either source, with its metrics. */
export function buildPractices(
  appointments: Map<string, AppointmentPractice>,
  patients: Map<string, RegisteredPractice>,
  areas: readonly AreaDefinition[],
  classify: Classify = notComparableReasons,
): PracticeMetrics[] {
  const areaBySubIcb = new Map(areas.map((a) => [a.subIcbCode, a.slug]));
  const codes = new Set<string>();
  for (const [code, p] of appointments) if (areaBySubIcb.has(p.subIcbCode)) codes.add(code);
  for (const [code, p] of patients) if (areaBySubIcb.has(p.subIcbCode)) codes.add(code);

  return [...codes].sort().map((code) => {
    const appt = appointments.get(code);
    const reg = patients.get(code);
    const subIcbCode = appt?.subIcbCode ?? reg!.subIcbCode;
    const registeredPatients = reg && reg.registeredPatients > 0 ? reg.registeredPatients : null;
    const breakdown = appt
      ? {
          appointments: appt.appointments,
          intervals: appt.intervals,
          modes: appt.modes,
          statuses: appt.statuses,
          hcpTypes: appt.hcpTypes,
        }
      : emptyBreakdown();
    return {
      odsCode: code,
      name: reg?.name ?? appt!.name,
      postcode: reg?.postcode ?? null,
      pcnCode: reg?.pcnCode ?? appt?.pcnCode ?? null,
      pcnName: reg?.pcnName ?? appt?.pcnName ?? null,
      subIcbCode,
      area: areaBySubIcb.get(subIcbCode)!,
      registeredPatients,
      appointmentsPer1000: appt ? per1000(appt.appointments, registeredPatients) : null,
      dataStatus: !appt
        ? "no-appointment-data"
        : registeredPatients === null
          ? "no-patient-count"
          : "complete",
      notComparable: classify(code, registeredPatients),
      ...breakdown,
    };
  });
}

interface Totals {
  breakdown: ReturnType<typeof emptyBreakdown>;
  appointmentsIncluded: number;
  patientsIncluded: number;
  patientsExpected: number;
  practicesExpected: number;
  practicesIncluded: number;
  /** Rates of comparable practices only. */
  rates: number[];
  practicesNotComparable: number;
}

function total(
  practices: Iterable<{
    code: string;
    appointments?: AppointmentPractice;
    patients?: RegisteredPractice;
  }>,
  classify: Classify,
): Totals {
  const t: Totals = {
    breakdown: emptyBreakdown(),
    appointmentsIncluded: 0,
    patientsIncluded: 0,
    patientsExpected: 0,
    practicesExpected: 0,
    practicesIncluded: 0,
    rates: [],
    practicesNotComparable: 0,
  };
  for (const { code, appointments, patients } of practices) {
    t.practicesExpected++;
    if (patients) t.patientsExpected += patients.registeredPatients;
    if (appointments) addBreakdown(t.breakdown, appointments);
    if (appointments && patients && patients.registeredPatients > 0) {
      t.practicesIncluded++;
      t.appointmentsIncluded += appointments.appointments;
      t.patientsIncluded += patients.registeredPatients;
      if (classify(code, patients.registeredPatients).length) t.practicesNotComparable++;
      else t.rates.push(per1000(appointments.appointments, patients.registeredPatients)!);
    }
  }
  return t;
}

function joined(
  appointments: Map<string, AppointmentPractice>,
  patients: Map<string, RegisteredPractice>,
  include: (subIcbCode: string) => boolean,
) {
  const codes = new Set<string>();
  for (const [code, p] of appointments) if (include(p.subIcbCode)) codes.add(code);
  for (const [code, p] of patients) if (include(p.subIcbCode)) codes.add(code);
  return [...codes].map((code) => ({
    code,
    appointments: appointments.get(code),
    patients: patients.get(code),
  }));
}

export function buildArea(
  area: AreaDefinition,
  appointments: Map<string, AppointmentPractice>,
  patients: Map<string, RegisteredPractice>,
  reportingPeriod: string,
  classify: Classify = notComparableReasons,
): AreaMetrics {
  const t = total(
    joined(appointments, patients, (code) => code === area.subIcbCode),
    classify,
  );
  return {
    slug: area.slug,
    name: area.name,
    description: area.description,
    subIcbCode: area.subIcbCode,
    reportingPeriod,
    ...t.breakdown,
    appointmentsIncluded: t.appointmentsIncluded,
    registeredPatientsIncluded: t.patientsIncluded,
    appointmentsPer1000: per1000(t.appointmentsIncluded, t.patientsIncluded),
    practiceSpread: spread(t.rates),
    practicesNotComparable: t.practicesNotComparable,
    coverage: coverage(
      t.practicesExpected,
      t.practicesIncluded,
      t.patientsExpected,
      t.patientsIncluded,
    ),
  };
}

export function buildEngland(
  appointments: Map<string, AppointmentPractice>,
  patients: Map<string, RegisteredPractice>,
  reportingPeriod: string,
  classify: Classify = (_code, patients) => notComparableReasons("", patients),
): EnglandMetrics {
  const t = total(
    joined(appointments, patients, () => true),
    classify,
  );
  return {
    name: "England",
    description: "All GP practices in England that report appointment data.",
    reportingPeriod,
    ...t.breakdown,
    appointmentsIncluded: t.appointmentsIncluded,
    registeredPatientsIncluded: t.patientsIncluded,
    appointmentsPer1000: per1000(t.appointmentsIncluded, t.patientsIncluded),
    practiceSpread: spread(t.rates),
    practicesNotComparable: t.practicesNotComparable,
    coverage: coverage(
      t.practicesExpected,
      t.practicesIncluded,
      t.patientsExpected,
      t.patientsIncluded,
    ),
  };
}

function overlaps(aLow: number, aHigh: number, bLow: number, bHigh: number): boolean {
  return aLow <= bHigh && bLow <= aHigh;
}

/**
 * How two areas' comparable practice rates overlap. Returns null when either
 * area has no comparable practices.
 */
export function compareAreas(
  a: AreaMetrics,
  b: AreaMetrics,
  practices: PracticeMetrics[],
): AreaComparison | null {
  const sa = a.practiceSpread;
  const sb = b.practiceSpread;
  if (!sa || !sb) return null;
  const ratesIn = (slug: string) =>
    practices
      .filter((p) => p.area === slug && p.notComparable.length === 0)
      .map((p) => p.appointmentsPer1000)
      .filter((r): r is number => r !== null);
  const ra = ratesIn(a.slug);
  const rb = ratesIn(b.slug);
  return {
    reportingPeriod: a.reportingPeriod,
    areas: [a.slug, b.slug],
    fullRangesOverlap: overlaps(sa.min, sa.max, sb.min, sb.max),
    middleHalvesOverlap: overlaps(
      sa.lowerQuartile,
      sa.upperQuartile,
      sb.lowerQuartile,
      sb.upperQuartile,
    ),
    aboveOtherMedian: [
      { area: a.slug, practices: ra.filter((r) => r > sb.median).length, of: ra.length },
      { area: b.slug, practices: rb.filter((r) => r > sa.median).length, of: rb.length },
    ],
  };
}
