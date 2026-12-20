/**
 * Reads the processed JSON in data/processed/, validated with the same Zod
 * schemas the pipeline used to write it. Pages read data only through here.
 *
 * Reads are synchronous on purpose: with Cache Components, synchronous file
 * reads complete during prerendering, so every page is static HTML.
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import { z } from "zod";
import {
  AreaComparison,
  AreaMetrics,
  EnglandMetrics,
  Manifest,
  MapData,
  MatchingReport,
  PeriodManifest,
  PracticeMetrics,
} from "./schemas";
import type { SearchEntry } from "./search";
import { practiceName } from "@/lib/format";

const ROOT = path.join(process.cwd(), "data", "processed");

/** Fewer months than this and the site holds back area comparisons (SPEC 6F). */
export const MIN_PERIODS_TO_COMPARE = 3;

function read<T extends z.ZodType>(file: string, schema: T): z.output<T> {
  const full = path.join(ROOT, file);
  let raw: unknown;
  try {
    raw = JSON.parse(readFileSync(full, "utf8"));
  } catch (error) {
    throw new Error(`Couldn't read processed data ${file}: ${(error as Error).message}`);
  }
  const parsed = schema.safeParse(raw);
  if (!parsed.success) {
    throw new Error(
      `Processed data ${file} doesn't match its schema: ${z.prettifyError(parsed.error)}`,
    );
  }
  return parsed.data;
}

export interface PeriodData {
  period: string;
  manifest: PeriodManifest;
  england: EnglandMetrics;
  areas: AreaMetrics[];
  practices: PracticeMetrics[];
  comparisons: AreaComparison[];
  matching: MatchingReport;
}

const cache = new Map<string, PeriodData>();

export function getManifest(): Manifest {
  return read("manifest.json", Manifest);
}

let map: MapData | undefined;

/** Area outlines and practice locations for the homepage background map. */
export function getMap(): MapData {
  map ??= read("map.json", MapData);
  return map;
}

export function getPeriod(period = getManifest().latestPeriod): PeriodData {
  const cached = cache.get(period);
  if (cached) return cached;
  const data: PeriodData = {
    period,
    manifest: read(`${period}/manifest.json`, PeriodManifest),
    england: read(`${period}/england.json`, EnglandMetrics),
    areas: read(`${period}/areas.json`, z.array(AreaMetrics)),
    practices: read(`${period}/practices.json`, z.array(PracticeMetrics)),
    comparisons: read(`${period}/comparisons.json`, z.array(AreaComparison)),
    matching: read(`${period}/matching-report.json`, MatchingReport),
  };
  cache.set(period, data);
  return data;
}

export function getArea(slug: string, period?: string) {
  const data = getPeriod(period);
  const area = data.areas.find((a) => a.slug === slug);
  if (!area) return null;
  return {
    area,
    england: data.england,
    practices: data.practices.filter((p) => p.area === slug),
    manifest: data.manifest,
  };
}

export function canCompare(): boolean {
  return getManifest().periods.length >= MIN_PERIODS_TO_COMPARE;
}

/** Every loaded month, oldest first, for month-by-month views. */
export function getTimeline(): PeriodData[] {
  return [...getManifest().periods].sort().map((period) => getPeriod(period));
}

export interface PracticeMonth {
  period: string;
  practice: PracticeMetrics | null;
  area: AreaMetrics | null;
  england: EnglandMetrics;
}

/** Every practice code in any loaded month, for static practice pages. */
export function getAllPracticeCodes(): string[] {
  const codes = new Set<string>();
  for (const month of getTimeline()) for (const p of month.practices) codes.add(p.odsCode);
  return [...codes].sort();
}

/**
 * One practice across every loaded month, oldest first. Returns null if the
 * practice isn't in any month. A month without the practice has practice null.
 */
export function getPracticeHistory(odsCode: string) {
  const months = getTimeline();
  const history: PracticeMonth[] = months.map((m) => {
    const practice = m.practices.find((p) => p.odsCode === odsCode) ?? null;
    return {
      period: m.period,
      practice,
      area: practice ? (m.areas.find((a) => a.slug === practice.area) ?? null) : null,
      england: m.england,
    };
  });
  const present = history.filter((h) => h.practice);
  if (present.length === 0) return null;
  const latestSeen = present[present.length - 1];
  const latestPeriod = months[months.length - 1].period;
  return {
    history,
    /** The most recent month the practice appears in. */
    latest: latestSeen as PracticeMonth & { practice: PracticeMetrics; area: AreaMetrics },
    inLatestPeriod: latestSeen.period === latestPeriod,
    latestPeriod,
  };
}

/** Search index: every practice in any loaded month, with its most recent details. */
export function getSearchIndex(): SearchEntry[] {
  const months = getTimeline();
  const latestPeriod = months[months.length - 1].period;
  const latest = new Map<string, { practice: PracticeMetrics; areaName: string; period: string }>();
  for (const m of months) {
    for (const p of m.practices) {
      const areaName = m.areas.find((a) => a.slug === p.area)?.name ?? p.area;
      latest.set(p.odsCode, { practice: p, areaName, period: m.period });
    }
  }
  return [...latest.values()].map(({ practice, areaName, period }) => ({
    odsCode: practice.odsCode,
    name: practiceName(practice.name),
    postcode: practice.postcode,
    areaName,
    current: period === latestPeriod,
  }));
}
