import { HCP_TYPES, INTERVALS, MODES, STATUSES } from "@/lib/data/schemas";

/** GP practice ODS codes: one letter then five digits, or Y then five characters (e.g. Y02002). */
const ODS_PRACTICE = /^[A-Z][0-9A-Z]{5}$/;

export class DataError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "DataError";
  }
}

/** Trims and upper-cases an ODS code, and rejects anything that isn't a valid practice code. */
export function normaliseOdsCode(raw: string): string {
  const code = raw.trim().toUpperCase();
  if (!ODS_PRACTICE.test(code)) {
    throw new DataError(`Invalid ODS practice code: ${JSON.stringify(raw)}`);
  }
  return code;
}

/** Collapses repeated whitespace. The source writes some labels as "8  to 14 Days". */
export function normaliseLabel(raw: string): string {
  return raw.trim().replace(/\s+/g, " ");
}

function oneOf<T extends readonly string[]>(allowed: T, what: string) {
  const set = new Set<string>(allowed);
  return (raw: string): T[number] => {
    const label = normaliseLabel(raw);
    if (!set.has(label)) {
      throw new DataError(
        `Unknown ${what}: ${JSON.stringify(raw)}. Expected one of: ${allowed.join(", ")}`,
      );
    }
    return label as T[number];
  };
}

export const toInterval = oneOf(INTERVALS, "booking interval");
export const toMode = oneOf(MODES, "appointment mode");
export const toStatus = oneOf(STATUSES, "appointment status");
export const toHcpType = oneOf(HCP_TYPES, "healthcare professional type");

/** Parses a whole, non-negative count. Rejects decimals, negatives and blanks. */
export function parseCount(raw: string, what = "count"): number {
  const value = raw.trim();
  if (!/^\d+$/.test(value)) {
    throw new DataError(`Invalid ${what}: ${JSON.stringify(raw)}`);
  }
  return Number(value);
}

/** Returns blank values as null, after trimming. */
export function optional(raw: string | undefined): string | null {
  const value = raw?.trim();
  return value ? value : null;
}
