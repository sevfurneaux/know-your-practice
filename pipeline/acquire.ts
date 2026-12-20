import { createHash } from "node:crypto";
import { createReadStream, createWriteStream } from "node:fs";
import { mkdir, readFile, rename, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import type { ReadableStream as WebReadableStream } from "node:stream/web";
import { DataError } from "./normalise";
import type { SourceSpec } from "./sources";

const USER_AGENT = "KnowYourPractice/0.1 (independent open data project; build-time data pipeline)";

export type FileKind = "zip" | "csv";

/** A file's kind, from the extension in its URL. */
export function fileKind(url: string): FileKind {
  const ext = new URL(url).pathname.toLowerCase().split(".").pop();
  if (ext === "zip" || ext === "csv") return ext;
  throw new DataError(`Expected a .zip or .csv file, got ${url}`);
}

const ALLOWED_TYPES: Record<FileKind, string[]> = {
  zip: ["application/zip", "application/x-zip-compressed", "application/octet-stream"],
  csv: ["text/csv", "application/csv", "application/octet-stream", "text/plain"],
};

export interface Downloaded {
  key: string;
  name: string;
  url: string;
  path: string;
  retrievedAt: string;
  contentType: string;
  bytes: number;
  sha256: string;
}

/** Finds file links on an NHS England publication page. */
export function findFileLinks(html: string, pageUrl: string): string[] {
  const links = new Set<string>();
  for (const match of html.matchAll(/href="([^"]+)"/g)) {
    const href = match[1].replace(/&amp;/g, "&");
    const url = new URL(href, pageUrl);
    if (url.hostname === "files.digital.nhs.uk") links.add(url.toString());
  }
  return [...links];
}

/** Picks exactly one link for each file the source needs. */
export function pickFiles(links: string[], source: SourceSpec): Map<string, string> {
  const picked = new Map<string, string>();
  for (const file of source.files) {
    const matches = links.filter((link) => file.pattern.test(new URL(link).pathname));
    if (matches.length !== 1) {
      throw new DataError(
        `${source.title}: expected 1 file matching ${file.pattern}, found ${matches.length}` +
          (matches.length ? `: ${matches.join(", ")}` : ""),
      );
    }
    picked.set(file.key, matches[0]);
  }
  return picked;
}

async function fetchChecked(url: string): Promise<Response> {
  const response = await fetch(url, { headers: { "user-agent": USER_AGENT }, redirect: "follow" });
  if (!response.ok) {
    throw new DataError(`HTTP ${response.status} ${response.statusText} for ${url}`);
  }
  return response;
}

export async function fetchPublicationPage(url: string): Promise<string> {
  const response = await fetchChecked(url);
  const type = response.headers.get("content-type") ?? "";
  if (!type.includes("text/html")) {
    throw new DataError(`Expected an HTML page at ${url}, got ${type || "no content type"}`);
  }
  return response.text();
}

export async function sha256File(file: string): Promise<string> {
  const hash = createHash("sha256");
  await pipeline(createReadStream(file), hash);
  return hash.digest("hex");
}

function fileNameFromUrl(url: string): string {
  return decodeURIComponent(path.basename(new URL(url).pathname)).replace(/\s+/g, "_");
}

/**
 * Downloads a file, or reuses an earlier download of the same URL when one is
 * already on disk (pass `refresh` to force a new download). A small
 * `<file>.meta.json` beside each download records where and when it came from.
 */
export async function download(
  key: string,
  url: string,
  dir: string,
  { refresh = false } = {},
): Promise<Downloaded> {
  await mkdir(dir, { recursive: true });
  const name = fileNameFromUrl(url);
  const target = path.join(dir, name);
  const metaPath = `${target}.meta.json`;

  if (!refresh) {
    try {
      const meta = JSON.parse(await readFile(metaPath, "utf8")) as Downloaded;
      const sha256 = await sha256File(target);
      if (meta.url === url && meta.sha256 === sha256) return { ...meta, key, path: target };
    } catch {
      // No usable earlier download: fetch it.
    }
  }

  const kind = fileKind(url);
  const response = await fetchChecked(url);
  const contentType = (response.headers.get("content-type") ?? "").split(";")[0].trim();
  if (!ALLOWED_TYPES[kind].includes(contentType)) {
    throw new DataError(`Unexpected content type "${contentType}" for ${url} (expected ${kind})`);
  }
  if (!response.body) throw new DataError(`Empty response body for ${url}`);

  const partial = `${target}.partial`;
  await pipeline(Readable.fromWeb(response.body as WebReadableStream), createWriteStream(partial));
  await rename(partial, target);

  const bytes = (await stat(target)).size;
  const expected = Number(response.headers.get("content-length"));
  if (expected && expected !== bytes) {
    throw new DataError(`Incomplete download of ${url}: got ${bytes} bytes, expected ${expected}`);
  }

  const result: Downloaded = {
    key,
    name,
    url,
    path: target,
    retrievedAt: new Date().toISOString(),
    contentType,
    bytes,
    sha256: await sha256File(target),
  };
  await writeFile(metaPath, JSON.stringify(result, null, 2));
  return result;
}

/** Finds and downloads every file a source needs for one period. */
export async function acquire(
  source: SourceSpec,
  period: string,
  rawRoot: string,
  options: { refresh?: boolean } = {},
): Promise<Map<string, Downloaded>> {
  const pageUrl = source.publicationUrl(period);
  const html = await fetchPublicationPage(pageUrl);
  const picked = pickFiles(findFileLinks(html, pageUrl), source);
  const dir = path.join(rawRoot, period, source.id);
  const result = new Map<string, Downloaded>();
  for (const file of source.files) {
    result.set(file.key, await download(file.key, picked.get(file.key)!, dir, options));
  }
  return result;
}
