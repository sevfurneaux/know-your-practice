/**
 * Data pipeline entry point: `pnpm data:build [--period 2026-09] [--refresh]`.
 *
 * acquire → parse and validate → match → calculate → check → write
 * `data/processed/<period>/*.json` and `data/processed/manifest.json`.
 *
 * Output is written only if every check passes. It never falls back to demo
 * data: a failure stops the build with a plain-English reason.
 */
import { mkdir, readFile, rename, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { parseArgs } from "node:util";
import { z } from "zod";
import {
  AreaComparison,
  AreaMetrics,
  EnglandMetrics,
  Manifest,
  MatchingReport,
  PERIOD_PATTERN,
  PeriodManifest,
  PracticeMetrics,
  type Check,
  type SourceStatus,
} from "@/lib/data/schemas";
import { acquire, type Downloaded } from "./acquire";
import { buildArea, buildEngland, buildPractices, compareAreas, matchPractices } from "./assemble";
import { reviewStudentList } from "./comparability";
import { DataError } from "./normalise";
import { readAppointments, readNationalTotal, readPatients } from "./read";
import {
  APPOINTMENTS,
  AREAS,
  nationalMonthLabel,
  ODS,
  PATIENTS,
  appointmentMonthLabel,
  patientSnapshotDate,
} from "./sources";

const ROOT = path.resolve(import.meta.dirname, "..");
const RAW = path.join(ROOT, "data", "raw");
const PROCESSED = path.join(ROOT, "data", "processed");

const integer = new Intl.NumberFormat("en-GB");

function log(message: string) {
  console.log(message);
}

function sourceFile(d: Downloaded, entriesUsed: SourceStatus["files"][number]["entriesUsed"]) {
  return {
    name: d.name,
    url: d.url,
    retrievedAt: d.retrievedAt,
    contentType: d.contentType,
    bytes: d.bytes,
    sha256: d.sha256,
    entriesUsed,
  };
}

async function writeJson(dir: string, name: string, schema: z.ZodType, data: unknown) {
  const parsed = schema.safeParse(data);
  if (!parsed.success) {
    throw new DataError(
      `Output ${name} doesn't match its schema: ${z.prettifyError(parsed.error)}`,
    );
  }
  await writeFile(path.join(dir, name), JSON.stringify(parsed.data, null, 2) + "\n");
  return name;
}

export async function build({ period, refresh }: { period: string; refresh: boolean }) {
  const started = performance.now();
  const monthLabel = appointmentMonthLabel(period);
  const snapshot = patientSnapshotDate(period);

  log(`Access Atlas data build for ${period}`);
  log(`  Downloading ${APPOINTMENTS.title} …`);
  const appointmentFiles = await acquire(APPOINTMENTS, period, RAW, { refresh });
  log(`  Downloading ${PATIENTS.title} …`);
  const patientFiles = await acquire(PATIENTS, period, RAW, { refresh });
  for (const d of [...appointmentFiles.values(), ...patientFiles.values()]) {
    log(`    ${d.name}: ${integer.format(d.bytes)} bytes, sha256 ${d.sha256.slice(0, 12)}…`);
  }

  log("  Reading appointments …");
  const appts = await readAppointments(appointmentFiles.get("practiceLevel")!.path, monthLabel);
  for (const e of appts.entriesUsed) log(`    used ${e.name}: ${integer.format(e.rows)} rows`);
  for (const e of appts.entriesSkipped) log(`    skipped ${e.name}: rows are for ${e.month}`);

  log("  Reading registered patients …");
  const pats = await readPatients(
    patientFiles.get("totals")!.path,
    patientFiles.get("mapping")!.path,
    snapshot,
  );
  const nationalTotal = await readNationalTotal(
    appointmentFiles.get("nationalOverview")!.path,
    nationalMonthLabel(period),
  );

  log("  Matching and calculating …");
  const matching = matchPractices(appts.practices, pats.practices, pats.duplicates, period);
  const england = buildEngland(appts.practices, pats.practices, period);
  const areas = AREAS.map((area) => buildArea(area, appts.practices, pats.practices, period));
  const practices = buildPractices(appts.practices, pats.practices, AREAS);
  const comparison = compareAreas(areas[0], areas[1], practices);
  const studentReview = reviewStudentList(practices);

  const checks: Check[] = [
    {
      name: "Practice-level total matches NHS England's national total",
      passed: nationalTotal === england.appointments,
      detail:
        nationalTotal === null
          ? `No ${nationalMonthLabel(period)} rows in National_Overview.csv`
          : `Practice level ${integer.format(england.appointments)}, national ${integer.format(nationalTotal)}`,
    },
    ...areas.map((a) => ({
      name: `${a.name} (${a.subIcbCode}) is present in both sources`,
      passed: a.coverage.practicesIncluded > 0,
      detail: `${a.coverage.practicesIncluded} of ${a.coverage.practicesExpected} practices included`,
    })),
    {
      name: "No practice is in a different Sub-ICB in each source",
      passed: matching.subIcbDisagreements.length === 0,
      detail: `${matching.subIcbDisagreements.length} disagreement(s)`,
    },
    {
      name: "No duplicate practices in the registered-patients file",
      passed: matching.duplicatePatientRows.length === 0,
      detail: `${matching.duplicatePatientRows.length} duplicate(s)`,
    },
    {
      name: "Hand-maintained student practice list is up to date",
      passed: studentReview.missing.length === 0 && studentReview.unlisted.length === 0,
      detail:
        [
          studentReview.missing.length &&
            `listed but not found: ${studentReview.missing.join(", ")}`,
          studentReview.unlisted.length &&
            `name suggests a student list but not listed: ${studentReview.unlisted.join(", ")}`,
        ]
          .filter(Boolean)
          .join("; ") || "All listed practices found, none missing",
    },
    {
      name: "Every breakdown sums to the appointment total",
      passed: [england, ...areas].every((m) =>
        [m.intervals, m.modes, m.statuses, m.hcpTypes].every(
          (b) => Object.values(b).reduce((s, n) => s + n, 0) === m.appointments,
        ),
      ),
      detail: "Intervals, modes, statuses and staff types",
    },
  ];

  for (const c of checks) log(`    ${c.passed ? "✓" : "✗"} ${c.name}: ${c.detail}`);
  const failed = checks.filter((c) => !c.passed);
  if (failed.length) {
    throw new DataError(`${failed.length} check(s) failed. Nothing was written.`);
  }

  const sources: SourceStatus[] = [
    {
      id: APPOINTMENTS.id,
      title: APPOINTMENTS.title,
      publisher: APPOINTMENTS.publisher,
      publicationUrl: APPOINTMENTS.publicationUrl(period),
      status: "loaded",
      reason: null,
      files: [
        sourceFile(appointmentFiles.get("practiceLevel")!, appts.entriesUsed),
        sourceFile(appointmentFiles.get("nationalOverview")!, []),
      ],
      limitations: APPOINTMENTS.limitations,
    },
    {
      id: PATIENTS.id,
      title: PATIENTS.title,
      publisher: PATIENTS.publisher,
      publicationUrl: PATIENTS.publicationUrl(period),
      status: "loaded",
      reason: null,
      files: [
        sourceFile(patientFiles.get("totals")!, [pats.entriesUsed.totals]),
        sourceFile(patientFiles.get("mapping")!, [pats.entriesUsed.mapping]),
      ],
      limitations: PATIENTS.limitations,
    },
    {
      id: ODS.id,
      title: ODS.title,
      publisher: ODS.publisher,
      publicationUrl: ODS.publicationUrl,
      status: "not-used",
      reason: ODS.reason,
      files: [],
      limitations: [],
    },
  ];

  // Write to a temporary folder, then swap it in, so a failure never leaves half an update.
  const finalDir = path.join(PROCESSED, period);
  const tempDir = `${finalDir}.tmp`;
  await rm(tempDir, { recursive: true, force: true });
  await mkdir(tempDir, { recursive: true });

  const files = [
    await writeJson(tempDir, "england.json", EnglandMetrics, england),
    await writeJson(tempDir, "areas.json", z.array(AreaMetrics), areas),
    await writeJson(tempDir, "practices.json", z.array(PracticeMetrics), practices),
    await writeJson(tempDir, "matching-report.json", MatchingReport, matching),
    await writeJson(
      tempDir,
      "comparisons.json",
      z.array(AreaComparison),
      comparison ? [comparison] : [],
    ),
  ];
  const pipelineSeconds = Math.round((performance.now() - started) / 100) / 10;
  await writeJson(tempDir, "manifest.json", PeriodManifest, {
    reportingPeriod: period,
    patientSnapshotDate: snapshot,
    builtAt: new Date().toISOString(),
    pipelineSeconds,
    sources,
    checks,
    files,
  });

  await rm(finalDir, { recursive: true, force: true });
  await rename(tempDir, finalDir);

  const manifestPath = path.join(PROCESSED, "manifest.json");
  let periods: string[] = [];
  try {
    periods = Manifest.parse(JSON.parse(await readFile(manifestPath, "utf8"))).periods;
  } catch {
    // First build: no manifest yet.
  }
  periods = [...new Set([...periods, period])].sort();
  await writeJson(PROCESSED, "manifest.json", Manifest, {
    latestPeriod: periods[periods.length - 1],
    periods,
  });

  log(`\nWrote data/processed/${period}/ in ${pipelineSeconds}s`);
  log(
    `  England: ${integer.format(england.appointments)} appointments, ` +
      `${england.coverage.practicesIncluded} of ${england.coverage.practicesExpected} practices included`,
  );
  for (const a of areas) {
    log(
      `  ${a.name}: ${integer.format(a.appointments)} appointments, ` +
        `${a.coverage.practicesIncluded}/${a.coverage.practicesExpected} practices, ` +
        `${(a.coverage.patientCoverage * 100).toFixed(1)}% of patients`,
    );
  }
  for (const a of areas) {
    const s = a.practiceSpread;
    if (s) {
      log(
        `  ${a.name} spread (${s.practices} comparable, ${a.practicesNotComparable} not comparable): ` +
          `${Math.round(s.min)} / ${Math.round(s.lowerQuartile)} / ${Math.round(s.median)} / ` +
          `${Math.round(s.upperQuartile)} / ${Math.round(s.max)} per 1,000`,
      );
    }
  }
  if (comparison) {
    log(
      `  Overlap: full ranges ${comparison.fullRangesOverlap ? "overlap" : "don't overlap"}, ` +
        `middle halves ${comparison.middleHalvesOverlap ? "overlap" : "don't overlap"}; ` +
        comparison.aboveOtherMedian
          .map((x) => `${x.practices} of ${x.of} ${x.area} practices above the other's median`)
          .join(", "),
    );
  }
  log(
    `  Matching: ${matching.matched} matched, ${matching.appointmentsOnly.length} appointments only, ` +
      `${matching.patientsOnly.length} patients only`,
  );
}

async function main() {
  const { values } = parseArgs({
    options: {
      period: { type: "string", default: "2026-09" },
      refresh: { type: "boolean", default: false },
    },
  });
  if (!PERIOD_PATTERN.test(values.period)) {
    throw new DataError(`--period must look like 2026-09, got ${values.period}`);
  }
  await build({ period: values.period, refresh: values.refresh });
}

main().catch((error: unknown) => {
  if (error instanceof DataError) {
    console.error(`\nData build failed: ${error.message}`);
  } else {
    console.error("\nData build failed with an unexpected error:");
    console.error(error);
  }
  process.exit(1);
});
