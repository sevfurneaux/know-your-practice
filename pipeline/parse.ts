import { createReadStream } from "node:fs";
import { stat } from "node:fs/promises";
import path from "node:path";
import type { Readable } from "node:stream";
import { parse } from "csv-parse";
import yauzl from "yauzl";
import { DataError } from "./normalise";

export type Row = Record<string, string>;

export interface CsvOptions {
  /** Columns that must be present. Extra columns are allowed. */
  required: readonly string[];
  /** Used in error messages. */
  label: string;
}

/**
 * Streams CSV rows as objects keyed by header. Handles a UTF-8 byte order
 * mark and quoted fields, and fails on a missing required column or a row
 * with the wrong number of fields.
 */
export async function* readCsv(
  input: Readable,
  { required, label }: CsvOptions,
): AsyncGenerator<Row> {
  const parser = input.pipe(
    parse({
      bom: true,
      columns: (header: string[]) => {
        const names = header.map((h) => h.trim());
        const missing = required.filter((c) => !names.includes(c));
        if (missing.length) {
          throw new DataError(
            `${label}: missing column(s) ${missing.join(", ")}. Found: ${names.join(", ")}`,
          );
        }
        return names;
      },
      skip_empty_lines: true,
    }),
  );
  input.on("error", (error) => parser.destroy(error));
  try {
    for await (const record of parser) yield record as Row;
  } catch (error) {
    if (error instanceof DataError) throw error;
    throw new DataError(`${label}: could not read CSV (${(error as Error).message})`);
  }
}

export function readCsvFile(file: string, options: CsvOptions): AsyncGenerator<Row> {
  return readCsv(createReadStream(file), options);
}

export interface ZipEntry {
  name: string;
  bytes: number;
  open: () => Promise<Readable>;
}

/** Lists the CSV files inside a ZIP, without extracting it to disk. */
export async function withZip<T>(
  file: string,
  callback: (entries: ZipEntry[]) => Promise<T>,
): Promise<T> {
  let zip: yauzl.ZipFile;
  try {
    zip = await yauzl.openPromise(file, { lazyEntries: true, autoClose: false });
  } catch (error) {
    throw new DataError(`Could not open ZIP ${file} (${(error as Error).message})`);
  }
  try {
    const entries: ZipEntry[] = [];
    for await (const entry of zip.eachEntry()) {
      if (entry.fileName.endsWith("/") || !entry.fileName.toLowerCase().endsWith(".csv")) continue;
      entries.push({
        name: entry.fileName,
        bytes: entry.uncompressedSize,
        open: () => zip.openReadStreamPromise(entry),
      });
    }
    return await callback(entries);
  } finally {
    zip.close();
  }
}

/**
 * Opens the one CSV in a file that is either a plain CSV or a ZIP holding
 * exactly one CSV.
 */
export async function withSingleCsv<T>(
  file: string,
  callback: (entry: ZipEntry) => Promise<T>,
): Promise<T> {
  if (file.toLowerCase().endsWith(".csv")) {
    const { size } = await stat(file);
    return callback({
      name: path.basename(file),
      bytes: size,
      open: async () => createReadStream(file),
    });
  }
  return withZip(file, async (entries) => {
    if (entries.length !== 1) {
      throw new DataError(`Expected one CSV in ${file}, found ${entries.length}`);
    }
    return callback(entries[0]);
  });
}
