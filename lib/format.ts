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
  return name
    .toLowerCase()
    .split(/(\s+|-|\/)/)
    .map((word) => {
      const upper = word.toUpperCase();
      if (keepUpper.has(upper)) return upper;
      if (/^dr$/i.test(word)) return "Dr";
      // Short words with no vowels are acronyms, such as LSMP or BMC.
      if (/^[a-z]{2,5}$/i.test(word) && !/[aeiouy]/i.test(word)) return upper;
      return word.charAt(0).toUpperCase() + word.slice(1);
    })
    .join("");
}
