const integer = new Intl.NumberFormat("en-GB", { maximumFractionDigits: 0 });

/** Formats a whole number with UK thousands separators, e.g. 12500 → "12,500". */
export function formatInteger(value: number): string {
  if (!Number.isFinite(value)) {
    throw new RangeError(`Expected a finite number, got ${value}`);
  }
  return integer.format(value);
}
