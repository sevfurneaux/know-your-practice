/**
 * Practice search. Pure functions over a small index, so it runs in the
 * browser with no server and can be tested directly.
 */
import { REGION, SITE_NAME } from "@/lib/site";

export interface SearchEntry {
  odsCode: string;
  name: string;
  postcode: string | null;
  areaName: string;
  /** False when the practice isn't in the latest month (closed or merged). */
  current: boolean;
}

export interface SearchResult {
  entry: SearchEntry;
  score: number;
}

const OUTWARD = /^[A-Z]{1,2}\d[A-Z\d]?$/;
const FULL_OR_PARTIAL_POSTCODE = /^[A-Z]{1,2}\d[A-Z\d]?\d[A-Z]{0,2}$/;
const ODS = /^[A-Z]\d{5}$/;

/**
 * Postcode areas the site covers, for the "outside the area" message: LS,
 * BD, HX (Halifax), HD (Huddersfield) and WF (Wakefield and Dewsbury). One
 * Calderdale practice is in OL14 (Todmorden); a search for it still finds
 * it, but OL as a whole is mostly Greater Manchester, so it isn't listed.
 */
export const COVERED_POSTCODE_AREAS = ["LS", "BD", "HX", "HD", "WF"];

function compact(value: string): string {
  return value.replace(/\s+/g, "").toUpperCase();
}

function outward(postcode: string): string {
  return postcode.trim().split(/\s+/)[0].toUpperCase();
}

export function looksLikePostcode(query: string): boolean {
  const q = compact(query);
  return OUTWARD.test(q) || FULL_OR_PARTIAL_POSTCODE.test(q);
}

/** Ranks practices against a query: ODS code, postcode district, postcode, then name. */
export function searchPractices(index: SearchEntry[], query: string, limit = 10): SearchResult[] {
  const q = query.trim();
  if (q.length < 2) return [];
  const c = compact(q);
  const words = q.toLowerCase().split(/\s+/).filter(Boolean);

  const results: SearchResult[] = [];
  for (const entry of index) {
    let score = 0;
    const code = entry.odsCode.toUpperCase();
    if (code === c) score = 100;
    else if (ODS.test(c) === false && /^[A-Z]\d{2,4}$/.test(c) && code.startsWith(c)) score = 40;

    if (entry.postcode) {
      const pc = compact(entry.postcode);
      if (OUTWARD.test(c) && outward(entry.postcode) === c) score = Math.max(score, 80);
      else if (c.length >= 5 && FULL_OR_PARTIAL_POSTCODE.test(c) && pc.startsWith(c)) {
        score = Math.max(score, pc === c ? 90 : 70);
      }
    }

    const name = entry.name.toLowerCase();
    if (name.startsWith(q.toLowerCase())) score = Math.max(score, 60);
    else if (words.every((w) => name.includes(w))) score = Math.max(score, 50);

    if (score > 0) results.push({ entry, score: entry.current ? score : score - 5 });
  }
  return results
    .sort((a, b) => b.score - a.score || a.entry.name.localeCompare(b.entry.name, "en-GB"))
    .slice(0, limit);
}

/** A plain-English message for a search that found nothing. */
export function noResultsMessage(query: string): string {
  if (looksLikePostcode(query)) {
    const area = compact(query).match(/^[A-Z]{1,2}/)?.[0] ?? "";
    if (!COVERED_POSTCODE_AREAS.includes(area)) {
      return `${SITE_NAME} only covers ${REGION} so far. Your postcode is outside it.`;
    }
    return `No practice in ${REGION} has that postcode. Try your practice's name, or a postcode district such as LS6.`;
  }
  return "No practices match. Try part of the name, a postcode district such as LS6, or the practice's ODS code.";
}
