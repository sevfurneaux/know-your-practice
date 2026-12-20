/**
 * Background map: `pnpm data:map`, after `pnpm data:build`.
 *
 * Writes `data/processed/map.json` with the outline of each area and the
 * location of every practice in the latest period. Locations come from Ordnance
 * Survey's Code-Point Open (one point per postcode) and outlines from the ONS
 * Sub-ICB boundaries. Both are on the British National Grid, so no projection
 * is needed: eastings and northings are already metres on a flat grid.
 */
import { createHash } from "node:crypto";
import { mkdir, readFile, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import { createInterface } from "node:readline";
import { MapData, Manifest, PracticeMetrics, type MapSource } from "@/lib/data/schemas";
import { z } from "zod";
import { DataError } from "./normalise";
import { withZip } from "./parse";
import { AREAS } from "./sources";

const ROOT = process.cwd();
const RAW = path.join(ROOT, "data", "raw", "map");
const PROCESSED = path.join(ROOT, "data", "processed");
const USER_AGENT = "KnowYourPractice/0.1 (independent open data project; build-time data pipeline)";

const CODE_POINT = {
  listing: "https://api.os.uk/downloads/v1/products/CodePointOpen/downloads",
  file: "codepo_gb.zip",
  source: {
    name: "Code-Point Open",
    publisher: "Ordnance Survey",
    url: "https://www.ordnancesurvey.co.uk/products/code-point-open",
    licence: "Open Government Licence v3.0",
    attribution:
      "Contains OS data © Crown copyright and database right 2026. Contains Royal Mail data © Royal Mail copyright and database right 2026. Contains National Statistics data © Crown copyright and database right 2026.",
  },
};

const BOUNDARIES = {
  service:
    "https://services1.arcgis.com/ESMARspQHYMw9BZ9/arcgis/rest/services/Sub_Integrated_Care_Board_Locations_April_2026_Boundaries_EN_BSC/FeatureServer/0",
  file: "sicbl-apr-2026-bsc.geojson",
  source: {
    name: "Sub Integrated Care Board Locations (April 2026) Boundaries EN BSC",
    publisher: "Office for National Statistics",
    url: "https://geoportal.statistics.gov.uk/",
    licence: "Open Government Licence v3.0",
    attribution:
      "Source: Office for National Statistics licensed under the Open Government Licence v.3.0. Contains OS data © Crown copyright and database right 2026.",
  },
};

/** Space around the region, in kilometres. */
const MARGIN_KM = 4;

async function fetchChecked(url: string): Promise<Response> {
  const response = await fetch(url, { headers: { "user-agent": USER_AGENT }, redirect: "follow" });
  if (!response.ok) throw new DataError(`HTTP ${response.status} for ${url}`);
  return response;
}

async function exists(file: string): Promise<boolean> {
  return stat(file).then(
    () => true,
    () => false,
  );
}

/** Downloads Code-Point Open once and checks it against the MD5 that OS publishes. */
async function codePoint(refresh: boolean): Promise<{ file: string; retrievedAt: string }> {
  const file = path.join(RAW, CODE_POINT.file);
  const metaPath = `${file}.meta.json`;
  if (!refresh && (await exists(metaPath))) {
    return { file, retrievedAt: JSON.parse(await readFile(metaPath, "utf8")).retrievedAt };
  }
  const listing = z
    .array(z.object({ url: z.url(), md5: z.string(), size: z.number(), format: z.string() }))
    .parse(await (await fetchChecked(CODE_POINT.listing)).json())
    .find((d) => d.format === "CSV");
  if (!listing) throw new DataError("Code-Point Open: no CSV download listed");
  const bytes = Buffer.from(await (await fetchChecked(listing.url)).arrayBuffer());
  const md5 = createHash("md5").update(bytes).digest("hex");
  if (md5 !== listing.md5) {
    throw new DataError(`Code-Point Open: MD5 ${md5} doesn't match the published ${listing.md5}`);
  }
  await writeFile(file, bytes);
  const retrievedAt = new Date().toISOString();
  await writeFile(metaPath, JSON.stringify({ url: listing.url, md5, retrievedAt }, null, 2));
  return { file, retrievedAt };
}

const Geometry = z.object({
  type: z.enum(["Polygon", "MultiPolygon"]),
  coordinates: z.array(z.any()),
});
const Boundaries = z.object({
  features: z.array(
    z.object({ properties: z.object({ SICBL26NM: z.string() }), geometry: Geometry }),
  ),
});

/** Downloads the five area outlines once, on the British National Grid (EPSG:27700). */
async function boundaries(refresh: boolean) {
  const file = path.join(RAW, BOUNDARIES.file);
  if (refresh || !(await exists(file))) {
    const where = AREAS.map((a) => `SICBL26NM='NHS West Yorkshire ICB - ${a.subIcbCode}'`).join(
      " OR ",
    );
    const query = new URLSearchParams({
      where,
      outFields: "SICBL26NM",
      outSR: "27700",
      f: "geojson",
    });
    const text = await (await fetchChecked(`${BOUNDARIES.service}/query?${query}`)).text();
    await writeFile(
      file,
      JSON.stringify({ retrievedAt: new Date().toISOString(), ...JSON.parse(text) }),
    );
  }
  const raw = JSON.parse(await readFile(file, "utf8"));
  return { data: Boundaries.parse(raw), retrievedAt: String(raw.retrievedAt) };
}

/** Postcode → [easting, northing] for the given postcode areas, such as LS and BD. */
async function postcodeLocations(file: string, areas: Set<string>) {
  const found = new Map<string, [number, number]>();
  await withZip(file, async (entries) => {
    for (const area of areas) {
      const entry = entries.find((e) =>
        e.name.toLowerCase().endsWith(`/${area.toLowerCase()}.csv`),
      );
      if (!entry) throw new DataError(`Code-Point Open: no file for postcode area ${area}`);
      // No header row: postcode, quality, easting, northing, then admin codes.
      const lines = createInterface({ input: await entry.open() });
      for await (const line of lines) {
        const [postcode, , easting, northing] = line.split(",").map((f) => f.replace(/"/g, ""));
        const e = Number(easting);
        const n = Number(northing);
        if (e > 0 && n > 0) found.set(postcode.replace(/\s+/g, ""), [e, n]);
      }
    }
  });
  return found;
}

/** An SVG path for a polygon's rings, in kilometres relative to the map's corner. */
function ringPath(rings: number[][][], toX: (e: number) => number, toY: (n: number) => number) {
  return rings
    .map((ring) => {
      const points: string[] = [];
      for (const [e, n] of ring) {
        const p = `${toX(e).toFixed(1)} ${toY(n).toFixed(1)}`;
        if (points[points.length - 1] !== p) points.push(p);
      }
      return `M${points.join("L")}Z`;
    })
    .join("");
}

/** A postcode without spaces, the form Code-Point Open uses as its key. */
const postcodeKey = (postcode: string | null) => (postcode ?? "").replace(/\s+/g, "");

async function main() {
  const refresh = process.argv.includes("--refresh");
  await mkdir(RAW, { recursive: true });

  const manifest = Manifest.parse(
    JSON.parse(await readFile(path.join(PROCESSED, "manifest.json"), "utf8")),
  );
  const period = manifest.latestPeriod;
  const practices = z
    .array(PracticeMetrics)
    .parse(JSON.parse(await readFile(path.join(PROCESSED, period, "practices.json"), "utf8")));

  const cp = await codePoint(refresh);
  const areaCodes = new Set(
    practices.flatMap((p) => (p.postcode ? [p.postcode.replace(/\d.*$/, "")] : [])),
  );
  const locations = await postcodeLocations(cp.file, areaCodes);

  const missing = practices.filter((p) => !locations.has(postcodeKey(p.postcode)));
  if (missing.length) {
    throw new DataError(
      `No Code-Point Open location for: ${missing.map((p) => `${p.odsCode} ${p.postcode ?? "(no postcode)"}`).join(", ")}`,
    );
  }

  const bounds = await boundaries(refresh);
  const shapes = AREAS.map((area) => {
    const feature = bounds.data.features.find(
      (f) => f.properties.SICBL26NM === `NHS West Yorkshire ICB - ${area.subIcbCode}`,
    );
    if (!feature) throw new DataError(`No boundary for ${area.name} (${area.subIcbCode})`);
    const polygons: number[][][][] =
      feature.geometry.type === "Polygon"
        ? [feature.geometry.coordinates as number[][][]]
        : (feature.geometry.coordinates as number[][][][]);
    return { slug: area.slug, polygons };
  });

  const xs = shapes.flatMap((s) => s.polygons.flatMap((p) => p.flatMap((r) => r.map((c) => c[0]))));
  const ys = shapes.flatMap((s) => s.polygons.flatMap((p) => p.flatMap((r) => r.map((c) => c[1]))));
  const minE = Math.min(...xs) - MARGIN_KM * 1000;
  const maxE = Math.max(...xs) + MARGIN_KM * 1000;
  const minN = Math.min(...ys) - MARGIN_KM * 1000;
  const maxN = Math.max(...ys) + MARGIN_KM * 1000;
  const toX = (e: number) => (e - minE) / 1000;
  const toY = (n: number) => (maxN - n) / 1000;

  const map = MapData.parse({
    width: Math.round(toX(maxE)),
    height: Math.round(toY(minN)),
    reportingPeriod: period,
    areas: shapes.map((s) => ({
      slug: s.slug,
      path: s.polygons.map((p) => ringPath(p, toX, toY)).join(""),
    })),
    practices: practices.map((p) => {
      const [e, n] = locations.get(postcodeKey(p.postcode))!;
      return { odsCode: p.odsCode, x: Number(toX(e).toFixed(2)), y: Number(toY(n).toFixed(2)) };
    }),
    sources: [
      { ...CODE_POINT.source, retrievedAt: cp.retrievedAt },
      { ...BOUNDARIES.source, retrievedAt: bounds.retrievedAt },
    ] satisfies MapSource[],
  });

  const out = path.join(PROCESSED, "map.json");
  await writeFile(out, `${JSON.stringify(map, null, 2)}\n`);
  const kb = ((await stat(out)).size / 1024).toFixed(1);
  console.log(
    `Map for ${period}: ${map.practices.length} practices, ${map.areas.length} areas, ${map.width}×${map.height} km, ${kb} KB`,
  );
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
