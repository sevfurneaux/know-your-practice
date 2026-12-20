const integer = new Intl.NumberFormat("en-GB", { maximumFractionDigits: 0 });

const MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

function finite(value: number): number {
  if (!Number.isFinite(value)) {
    throw new RangeError(`Expected a finite number, got ${value}`);
  }
  return value;
}

/** Formats a whole number with UK thousands separators, e.g. 12500 → "12,500". */
export function formatInteger(value: number): string {
  return integer.format(finite(value));
}

/** A rate per 1,000, shown as a whole number. Null shows as "Not available". */
export function formatRate(value: number | null): string {
  return value === null ? "Not available" : formatInteger(value);
}

/** A share between 0 and 1 as a percentage, e.g. 0.4436 → "44.4%". */
export function formatPercent(share: number, digits = 1): string {
  return `${(finite(share) * 100).toFixed(digits)}%`;
}

/** "2026-09" → "September 2026". */
export function formatPeriod(period: string): string {
  const [year, month] = period.split("-").map(Number);
  if (!year || !month || month < 1 || month > 12) {
    throw new RangeError(`Expected a period like 2026-09, got ${period}`);
  }
  return `${MONTHS[month - 1]} ${year}`;
}

/** "2026-09-01" → "1 September 2026". */
export function formatDate(isoDate: string): string {
  const [year, month, day] = isoDate.slice(0, 10).split("-").map(Number);
  return `${day} ${MONTHS[month - 1]} ${year}`;
}

/** Joins words as "a, b and c". */
export function listWords(words: string[]): string {
  if (words.length <= 1) return words.join("");
  return `${words.slice(0, -1).join(", ")} and ${words[words.length - 1]}`;
}

/** Practice names arrive in capitals; this makes them readable without guessing. */
export function practiceName(name: string): string {
  const keepUpper = new Set(["GP", "NHS", "LLP", "PCN", "UK", "PMS", "&"]);
  const parts = name.toLowerCase().split(/(\s+|-|\/)/);
  let previous = "";
  return parts
    .map((word) => {
      if (/^\s+$|^-$|^\/$/.test(word) || word === "") return word;
      const after = previous;
      previous = word;
      // A word in brackets: short ones are acronyms, such as (AWC); others are capitalised.
      const bracketed = word.match(/^\(([a-z]+)\)$/i);
      if (bracketed) {
        const inner = bracketed[1];
        return inner.length <= 4
          ? `(${inner.toUpperCase()})`
          : `(${inner.charAt(0).toUpperCase()}${inner.slice(1)})`;
      }
      const upper = word.toUpperCase();
      if (keepUpper.has(upper)) return upper;
      if (/^dr$/i.test(word)) return "Dr";
      // Two letters straight after "Dr" are initials, such as Dr IA Gilkar.
      if (/^dr$/i.test(after) && /^[a-z]{2}$/i.test(word)) return upper;
      // Short words with no vowels are acronyms, such as LSMP or BMC.
      if (/^[a-z]{2,5}$/i.test(word) && !/[aeiouy]/i.test(word)) return upper;
      return word.charAt(0).toUpperCase() + word.slice(1);
    })
    .join("");
}

/**
 * A shade from 1 to 5 for a share, on a fixed scale of 20-point steps, so the
 * same shade means the same share on every page. The number is always shown
 * too, so the colour is never the only cue.
 */
export function shareLevel(share: number): 1 | 2 | 3 | 4 | 5 {
  return Math.min(5, Math.max(1, Math.floor(share * 5) + 1)) as 1 | 2 | 3 | 4 | 5;
}

/** "August 2026" and "October 2026" → "August to October 2026". */
export function periodRange(from: string, to: string): string {
  const a = formatPeriod(from);
  const b = formatPeriod(to);
  if (from === to) return b;
  return from.slice(0, 4) === to.slice(0, 4) ? `${a.split(" ")[0]} to ${b}` : `${a} to ${b}`;
}

/** Simple fractions people read easily, from "1 in 10" to "9 in 10". */
const FRACTIONS: [number, number][] = [
  [1, 10],
  [1, 5],
  [1, 4],
  [1, 3],
  [2, 5],
  [1, 2],
  [3, 5],
  [2, 3],
  [3, 4],
  [4, 5],
  [9, 10],
];

/**
 * A share in words, such as "about 3 in 4" for 0.75 or "about 2 in 3" for
 * 0.68. Uses the nearest simple fraction; very small or large shares say so.
 */
export function shareInWords(share: number): string {
  if (share < 0.05) return "fewer than 1 in 20";
  if (share < 0.08) return "fewer than 1 in 10";
  if (share > 0.97) return "almost all";
  if (share >= 0.93) return "more than 9 in 10";
  const [n, d] = FRACTIONS.reduce((best, f) =>
    Math.abs(f[0] / f[1] - share) < Math.abs(best[0] / best[1] - share) ? f : best,
  );
  return `about ${n} in ${d}`;
}

/** "About 3 in 4 appointments at Newton Surgery were same-day (75%)." */
export function shareSentence(share: number, were: string, practice: string): string {
  const words = shareInWords(share);
  const phrase = words === "almost all" ? "almost all appointments" : `${words} appointments`;
  return `${phrase[0].toUpperCase()}${phrase.slice(1)} at ${practice} were ${were} (${formatPercent(share, 0)}).`;
}
