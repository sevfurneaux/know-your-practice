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
  MatchingReport,
  PeriodManifest,
  PracticeMetrics,
} from "./schemas";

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
