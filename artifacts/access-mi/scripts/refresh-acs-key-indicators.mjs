#!/usr/bin/env node
/**
 * Regenerates src/data/acs-key-indicators.generated.ts: the ACS 5-Year values
 * behind the county cross-domain indicators, the Michigan benchmarks, the ZIP
 * quick stats and the ZIP data story.
 *
 * Source: the Census Bureau's table-based Summary File on www2.census.gov
 * (no API key; see lib/acs-summary-file.mjs). One vintage for every value.
 * A missing table, row or county is fatal and leaves the committed file alone.
 * Suppressed Census estimates become null.
 *
 * Usage: NODE_USE_ENV_PROXY=1 node scripts/refresh-acs-key-indicators.mjs [dir]
 * With [dir], reads acsdt5y<year>-<table>.dat files from that directory
 * instead of downloading them.
 */
import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { parseGeoRows, summaryFileBase } from "./lib/acs-summary-file.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, "..");
const OUT = path.join(root, "src/data/acs-key-indicators.generated.ts");

const YEAR = 2024; // 2020-2024 5-Year release
const VINTAGE = `${YEAR - 4}-${YEAR}`;
/** ZCTAs used by the ZIP data story (48204, 48236) and geocare.ts (48104, 49853)
 * but not listed in zip-quickstats.ts. */
const EXTRA_ZCTAS = ["48104", "48204", "48236", "49853"];

const v = (table, n) => `${table}_${String(n).padStart(3, "0")}E`;
const range = (table, from, to) =>
  Array.from({ length: to - from + 1 }, (_, i) => v(table, from + i));

/** field -> how it is computed. `total` is a plain sum of counts. `pct` is 100 * sum(num) / (sum(den) - sum(less)). */
const FIELDS = {
  population: { cell: v("B01003", 1) },
  medianIncome: { cell: v("B19013", 1) },
  medianRent: { cell: v("B25064", 1) },
  medianIncomeMoe: { cell: "B19013_001M" },
  medianRentMoe: { cell: "B25064_001M" },
  under200Poverty: { total: range("C17002", 2, 7) },
  povertyRate: { num: [v("B17001", 2)], den: [v("B17001", 1)] },
  rentBurden: { num: range("B25070", 7, 10), den: [v("B25070", 1)], less: [v("B25070", 11)] },
  vehicleAccess: { num: [v("B08201", 1)], minus: [v("B08201", 2)], den: [v("B08201", 1)] },
  commuteTime: { mean: v("B08013", 1), over: v("B08303", 1) },
  bachelorRate: { num: range("B15003", 22, 25), den: [v("B15003", 1)] },
  homeownershipRate: { num: [v("B25003", 2)], den: [v("B25003", 1)] },
  unemploymentRate: { num: [v("B23025", 5)], den: [v("B23025", 3)] },
};
const COUNTY_FIELDS = ["population", "medianIncome", "povertyRate", "medianRent", "rentBurden", "vehicleAccess", "commuteTime"];
const STATE_FIELDS = [...COUNTY_FIELDS, "bachelorRate", "homeownershipRate", "unemploymentRate"];
const ZCTA_FIELDS = ["population", "medianIncome", "medianIncomeMoe", "medianRent", "medianRentMoe", "under200Poverty"];

const varsOf = (f) => [f.cell, f.mean, f.over, ...(f.total ?? []), ...(f.num ?? []), ...(f.minus ?? []), ...(f.den ?? []), ...(f.less ?? [])].filter(Boolean);
const ALL_VARS = [...new Set(Object.values(FIELDS).flatMap(varsOf))];
const TABLES = [...new Set(ALL_VARS.map((x) => x.split("_")[0]))].sort();

function compute(id, cells) {
  const f = FIELDS[id];
  const get = (name) => cells.get(name) ?? null;
  const sum = (names = []) =>
    names.reduce((s, n) => (s === null || get(n) === null ? null : s + get(n)), 0);
  if (f.cell) return get(f.cell);
  if (f.total) return sum(f.total);
  if (f.mean) {
    const total = get(f.mean);
    const workers = get(f.over);
    return total === null || !workers ? null : Math.round((total / workers) * 10) / 10;
  }
  const num = sum(f.num);
  const minus = sum(f.minus);
  const den = sum(f.den);
  const less = sum(f.less);
  if (num === null || minus === null || den === null || less === null || den - less <= 0) return null;
  const pct = (100 * (num - minus)) / (den - less);
  if (pct < 0 || pct > 100) throw new Error(`Sanity: ${id} = ${pct}`);
  return Math.round(pct * 10) / 10;
}

async function countyFips() {
  const src = await readFile(path.join(root, "src/data/census-geographies.ts"), "utf8");
  const start = src.indexOf("MI_COUNTY_FIPS");
  const body = src.slice(src.indexOf("{", start) + 1, src.indexOf("}", start));
  const out = [];
  for (const m of body.matchAll(/(?:"([^"]+)"|\b([A-Z][\w. ]*))\s*:\s*"(\d{3})"/g)) {
    out.push([(m[1] ?? m[2]).trim(), `26${m[3]}`]);
  }
  if (out.length !== 83) throw new Error(`Expected 83 counties in the registry, parsed ${out.length}`);
  return out.sort((a, b) => a[1].localeCompare(b[1]));
}

async function zctas() {
  const src = await readFile(path.join(root, "src/data/zip-quickstats.ts"), "utf8");
  const listed = [...src.matchAll(/zip: "(\d{5})",/g)].map((m) => m[1]);
  if (listed.length === 0) throw new Error("No ZIPs parsed from zip-quickstats.ts");
  return [...new Set([...listed, ...EXTRA_ZCTAS])].sort();
}

async function loadTable(table, dir) {
  const file = `acsdt5y${YEAR}-${table.toLowerCase()}.dat`;
  if (dir) return readFile(path.join(dir, file), "utf8");
  const url = `${summaryFileBase(YEAR)}/${file}`;
  const res = await fetch(url, { headers: { "user-agent": "accessmi-data-refresh" } });
  if (!res.ok) throw new Error(`${url} returned ${res.status}`);
  return res.text();
}

const counties = await countyFips();
const zips = await zctas();
const geos = new Map(); // GEO_ID -> Map<variable, value>
const wanted = ["0400000US26", ...counties.map(([, f]) => `0500000US${f}`), ...zips.map((z) => `860Z200US${z}`)];

for (const table of TABLES) {
  const text = await loadTable(table, process.argv[2]);
  const names = ALL_VARS.filter((x) => x.startsWith(`${table}_`));
  const rows = new Map();
  for (const [prefix, strip] of [["0400000US26", ""], ["0500000US26", ""], ["860Z200US4", ""]]) {
    for (const [id, cells] of parseGeoRows(text, names, prefix, strip)) rows.set(id, cells);
  }
  for (const id of wanted) {
    const cells = rows.get(id);
    if (!cells) throw new Error(`${table}: no row for ${id}`);
    const target = geos.get(id) ?? new Map();
    for (const [k, val] of cells) target.set(k, val);
    geos.set(id, target);
  }
  console.log(`${table}: ${wanted.length} rows`);
}

const record = (id, fields) => Object.fromEntries(fields.map((f) => [f, compute(f, geos.get(id))]));
const literal = (o) => `{ ${Object.entries(o).map(([k, x]) => `${k}: ${JSON.stringify(x)}`).join(", ")} }`;

const state = record("0400000US26", STATE_FIELDS);
const retrieved = new Date().toISOString().slice(0, 10);

await writeFile(
  OUT,
  `// GENERATED by scripts/refresh-acs-key-indicators.mjs - do not edit by hand.
/**
 * U.S. Census Bureau American Community Survey 5-Year estimates, ${VINTAGE}.
 * Files: ${summaryFileBase(YEAR)}/acsdt5y${YEAR}-<table>.dat
 * Retrieved: ${retrieved}
 * Tables: ${TABLES.join(", ")}
 * Rows: Michigan 0400000US26, counties 0500000US26xxx, ZCTAs 860Z200USxxxxx.
 * Cells (API names; file column B19013_E001 is B19013_001E):
 *   population         B01003_001E
 *   medianIncome       B19013_001E
 *   medianRent         B25064_001E
 *   *Moe               the matching _001M cell, 90% margin of error (ZCTAs)
 *   under200Poverty    C17002_002E..007E, residents under 200% of poverty (ZCTAs)
 *   povertyRate        B17001_002E / B17001_001E
 *   rentBurden         (B25070_007E..010E) / (B25070_001E - B25070_011E), 30% or more
 *   vehicleAccess      (B08201_001E - B08201_002E) / B08201_001E
 *   commuteTime        B08013_001E / B08303_001E, mean minutes
 *   bachelorRate       (B15003_022E..025E) / B15003_001E
 *   homeownershipRate  B25003_002E / B25003_001E
 *   unemploymentRate   B23025_005E / B23025_003E
 * Rates are percents to one decimal. Margins of error are carried for ZCTA medians only.
 * null means Census published no usable estimate.
 */

export const ACS_KEY_VINTAGE = "${VINTAGE}";
export const ACS_KEY_END_YEAR = ${YEAR};
export const ACS_KEY_RETRIEVED = "${retrieved}";

export interface AcsCountyIndicators {
${COUNTY_FIELDS.map((f) => `  ${f}: number | null;`).join("\n")}
}

export interface AcsStateIndicators extends AcsCountyIndicators {
  bachelorRate: number | null;
  homeownershipRate: number | null;
  unemploymentRate: number | null;
}

export interface AcsZctaIndicators {
${ZCTA_FIELDS.map((f) => `  ${f}: number | null;`).join("\n")}
}

export const ACS_STATE_INDICATORS: AcsStateIndicators = ${literal(state)};

export const ACS_COUNTY_INDICATORS: Record<string, AcsCountyIndicators> = {
${counties.map(([name, f]) => `  ${JSON.stringify(name)}: ${literal(record(`0500000US${f}`, COUNTY_FIELDS))},`).join("\n")}
};

export const ACS_ZCTA_INDICATORS: Record<string, AcsZctaIndicators> = {
${zips.map((z) => `  "${z}": ${literal(record(`860Z200US${z}`, ZCTA_FIELDS))},`).join("\n")}
};
`,
);
console.log(`wrote ${counties.length} counties, ${zips.length} ZCTAs; Michigan ${literal(state)}`);
