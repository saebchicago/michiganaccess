#!/usr/bin/env node
/**
 * EPA ECHO county snapshot, built from EPA's bulk download.
 *
 * WHY
 * ---
 * ECHO's web service throttles and blocks shared cloud IPs (HTTP 429 from
 * Netlify, then 429 and 403 from GitHub runners in December 2026). EPA also
 * publishes the same facility data as one weekly file, the ECHO Exporter,
 * meant for bulk use. This reads that file, so one download covers all 83
 * counties.
 *   https://echo.epa.gov/tools/data-downloads
 *
 * WHAT
 * ----
 * Michigan rows with FAC_ACTIVE_FLAG=Y, grouped by the county name in EPA's
 * facility record (FIPS code when the name is blank or unrecognized). Counts
 * and the facility list come from every active facility in the county.
 *
 * FAIL-SAFE
 * ---------
 * A short download, a missing column, too few Michigan rows or an empty county
 * stops the run and writes nothing. When EPA's file has not changed since the
 * committed snapshot, nothing is downloaded.
 *
 * Usage:
 *   node scripts/refresh-epa-echo.mjs
 *   node scripts/refresh-epa-echo.mjs --force           # ignore "unchanged"
 *   node scripts/refresh-epa-echo.mjs --zip=/tmp/x.zip  # use a local copy
 *   node scripts/refresh-epa-echo.mjs --out=/tmp/x.json # write elsewhere
 *   node scripts/refresh-epa-echo.mjs --dry-run
 */

import { spawn } from "node:child_process";
import { createWriteStream, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import { StringDecoder } from "node:string_decoder";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(here, "..");
const OUT_DEFAULT = path.join(ROOT, "src/data/epa-echo-county.generated.json");
const REGISTRY = path.join(ROOT, "src/data/census-geographies.ts");

const FILE_URL = "https://echo.epa.gov/files/echodownloads/echo_exporter.zip";
const HEADERS = { "User-Agent": "accessmi.org data refresh" };
/** Michigan had about 31,000 active facilities in December 2026. */
const MIN_ACTIVE_ROWS = 20000;
const COLUMNS = [
  "REGISTRY_ID", "FAC_NAME", "FAC_STREET", "FAC_CITY", "FAC_STATE", "FAC_COUNTY",
  "FAC_FIPS_CODE", "FAC_ACTIVE_FLAG", "FAC_FORMAL_ACTION_COUNT", "FAC_QTRS_WITH_NC",
  "AIR_FLAG", "NPDES_FLAG", "SDWIS_FLAG", "RCRA_FLAG", "TRI_FLAG",
];

const args = Object.fromEntries(
  process.argv.slice(2).map((a) => {
    const [k, v] = a.replace(/^--/, "").split("=");
    return [k, v ?? true];
  }),
);

/** County names from the 83-county FIPS registry, e.g. "Grand Traverse". */
export function readCountyNames(src) {
  const block = src.slice(src.indexOf("MI_COUNTY_FIPS"));
  const body = block.slice(block.indexOf("{") + 1, block.indexOf("}"));
  const names = [...body.matchAll(/["']?([A-Za-z .'-]+?)["']?\s*:\s*["']\d{3}["']/g)].map(
    (m) => m[1].trim(),
  );
  return names;
}

export function toCount(v) {
  if (v === null || v === undefined || v === "") return null;
  const n = Number.parseInt(String(v), 10);
  return Number.isFinite(n) ? n : null;
}

/** Name and three-digit FIPS pairs from the registry. */
export function readCountyFips(src) {
  const block = src.slice(src.indexOf("MI_COUNTY_FIPS"));
  const body = block.slice(block.indexOf("{") + 1, block.indexOf("}"));
  return [...body.matchAll(/["']?([A-Za-z .'-]+?)["']?\s*:\s*["'](\d{3})["']/g)].map((m) => [
    m[1].trim(),
    m[2],
  ]);
}

const countyKey = (s) =>
  String(s ?? "")
    .toUpperCase()
    .replace(/\bSAINT\b/g, "ST")
    .replace(/\bCOUNTY\b/g, "")
    .replace(/[^A-Z]/g, "");

/** Returns a function mapping an EPA row to a registry county name, or null. */
export function countyResolver(pairs) {
  const byName = new Map(pairs.map(([name]) => [countyKey(name), name]));
  const byFips = new Map(pairs.map(([name, fips]) => [`26${fips}`, name]));
  return (row) => byName.get(countyKey(row.FAC_COUNTY)) ?? byFips.get(row.FAC_FIPS_CODE) ?? null;
}

/**
 * Incremental CSV reader: feed it text, get one array of fields per record.
 * Quoted fields may hold commas, doubled quotes and newlines. `wants` skips
 * the field split for records that cannot match, which keeps a 2 GB file fast.
 */
export function csvReader(onRecord, wants = () => true) {
  let buffer = "";
  let pending = "";
  let open = false;
  const emit = (line) => {
    for (let i = line.indexOf('"'); i !== -1; i = line.indexOf('"', i + 1)) open = !open;
    pending += pending ? `\n${line}` : line;
    if (open) return;
    if (pending && wants(pending)) onRecord(splitRecord(pending.replace(/\r$/, "")));
    pending = "";
  };
  return {
    write(text) {
      buffer += text;
      let start = 0;
      for (let end = buffer.indexOf("\n"); end !== -1; end = buffer.indexOf("\n", start)) {
        emit(buffer.slice(start, end));
        start = end + 1;
      }
      buffer = buffer.slice(start);
    },
    end() {
      if (buffer) emit(buffer);
      buffer = "";
      if (open) throw new Error("file ended inside a quoted field");
    },
  };
}

function splitRecord(record) {
  const fields = [];
  let field = "";
  let quoted = false;
  for (let i = 0; i < record.length; i++) {
    const c = record[i];
    if (quoted) {
      if (c !== '"') field += c;
      else if (record[i + 1] === '"') field += record[++i];
      else quoted = false;
    } else if (c === '"') quoted = true;
    else if (c === ",") {
      fields.push(field);
      field = "";
    } else field += c;
  }
  fields.push(field);
  return fields;
}

/** Keep the fields the site renders. Takes one ECHO Exporter row. */
export function trimFacility(f) {
  const flag = (k) => f[k] === "Y";
  return {
    id: String(f.REGISTRY_ID ?? ""),
    name: String(f.FAC_NAME ?? ""),
    address: String(f.FAC_STREET ?? ""),
    city: String(f.FAC_CITY ?? ""),
    programs: [
      ...(flag("AIR_FLAG") ? ["CAA"] : []),
      ...(flag("NPDES_FLAG") ? ["CWA"] : []),
      ...(flag("RCRA_FLAG") ? ["RCRA"] : []),
      ...(flag("SDWIS_FLAG") ? ["SDWA"] : []),
    ],
    qtrsNoncompliance3yr: toCount(f.FAC_QTRS_WITH_NC),
    formalActions5yr: toCount(f.FAC_FORMAL_ACTION_COUNT),
    triReporter: flag("TRI_FLAG"),
  };
}

/** Build one county record from that county's active rows. Exported for tests. */
export function buildCountyRecord(rows) {
  const count = (test) => rows.filter(test).length;
  const over0 = (v) => (toCount(v) ?? 0) > 0;
  const noncompliant = rows
    .map(trimFacility)
    .filter((f) => (f.qtrsNoncompliance3yr ?? 0) > 0)
    .sort(
      (a, b) =>
        b.qtrsNoncompliance3yr - a.qtrsNoncompliance3yr ||
        (b.formalActions5yr ?? 0) - (a.formalActions5yr ?? 0) ||
        a.name.localeCompare(b.name),
    )
    .slice(0, 10);
  return {
    summary: {
      total: rows.length,
      caa: count((r) => r.AIR_FLAG === "Y"),
      cwa: count((r) => r.NPDES_FLAG === "Y"),
      rcra: count((r) => r.RCRA_FLAG === "Y"),
      tri: count((r) => r.TRI_FLAG === "Y"),
      noncompliance3yr: count((r) => over0(r.FAC_QTRS_WITH_NC)),
      formalAction5yr: count((r) => over0(r.FAC_FORMAL_ACTION_COUNT)),
    },
    rowsSampled: rows.length,
    noncompliant,
  };
}

/** Group active Michigan rows from a stream of CSV text. Exported for tests. */
export async function collectCounties(chunks, pairs) {
  const resolve = countyResolver(pairs);
  const rows = new Map(pairs.map(([name]) => [name, []]));
  let header = null;
  let active = 0;
  let unplaced = 0;
  const reader = csvReader(
    (fields) => {
      if (!header) {
        header = new Map(fields.map((name, i) => [name, i]));
        const missing = COLUMNS.filter((c) => !header.has(c));
        if (missing.length) throw new Error(`EPA file is missing columns: ${missing.join(", ")}`);
        return;
      }
      const row = Object.fromEntries(COLUMNS.map((c) => [c, fields[header.get(c)] ?? ""]));
      if (row.FAC_STATE !== "MI" || row.FAC_ACTIVE_FLAG !== "Y") return;
      active++;
      const county = resolve(row);
      if (county) rows.get(county).push(row);
      else unplaced++;
    },
    (record) => !header || record.includes('"MI"'),
  );
  const decoder = new StringDecoder("utf8");
  for await (const chunk of chunks) reader.write(decoder.write(chunk));
  reader.write(decoder.end());
  reader.end();
  return { rows, active, unplaced };
}

/** Run the guards and build every county's record. Exported for tests. */
export function buildSnapshot({ rows, active }, nowIso, minRows = MIN_ACTIVE_ROWS) {
  if (active < minRows) throw new Error(`only ${active} active Michigan facilities; expected at least ${minRows}`);
  const counties = {};
  for (const [county, list] of [...rows].sort(([a], [b]) => a.localeCompare(b))) {
    if (!list.length) throw new Error(`no active facilities for ${county} County`);
    counties[county] = { ...buildCountyRecord(list), fetchedAt: nowIso };
  }
  return counties;
}

function readProvenance(file) {
  try {
    return JSON.parse(readFileSync(file, "utf8")).provenance ?? {};
  } catch {
    return {};
  }
}

async function request(method) {
  const res = await fetch(FILE_URL, { method, headers: HEADERS, signal: AbortSignal.timeout(20 * 60 * 1000) });
  if (!res.ok) throw new Error(`EPA returned HTTP ${res.status} for ${FILE_URL}`);
  return res;
}

async function download(dir) {
  const res = await request("GET");
  const file = path.join(dir, "echo_exporter.zip");
  await pipeline(Readable.fromWeb(res.body), createWriteStream(file));
  const expected = Number(res.headers.get("content-length") ?? 0);
  const got = statSync(file).size;
  if (expected && got !== expected) throw new Error(`short download: ${got} of ${expected} bytes`);
  return { file, modified: res.headers.get("last-modified") };
}

/** Stream the CSV out of the zip; a damaged archive fails the run. */
async function* unzipCsv(zip) {
  const child = spawn("unzip", ["-p", zip, "ECHO_EXPORTER.csv"], { stdio: ["ignore", "pipe", "inherit"] });
  const exit = new Promise((resolve, reject) => {
    child.on("error", reject);
    child.on("close", resolve);
  });
  yield* child.stdout;
  const code = await exit;
  if (code !== 0) throw new Error(`unzip exited with ${code}`);
}

const isoDate = (httpDate) => (httpDate ? new Date(httpDate).toISOString() : null);

async function main() {
  const pairs = readCountyFips(readFileSync(REGISTRY, "utf8"));
  if (pairs.length !== 83) throw new Error(`expected 83 counties, read ${pairs.length}`);
  const out = args.out ? path.resolve(String(args.out)) : OUT_DEFAULT;

  if (!args.zip && !args.force) {
    const current = readProvenance(out);
    const latest = isoDate((await request("HEAD")).headers.get("last-modified"));
    if (latest && current.source_file_modified === latest && current.counties_covered === 83) {
      console.log(`EPA file unchanged since ${latest}; nothing to do.`);
      return;
    }
  }

  const dir = mkdtempSync(path.join(tmpdir(), "echo-"));
  try {
    const source = args.zip ? { file: path.resolve(String(args.zip)), modified: null } : await download(dir);
    const collected = await collectCounties(unzipCsv(source.file), pairs);
    const now = new Date().toISOString();
    const counties = buildSnapshot(collected, now);
    console.log(`${collected.active} active Michigan facilities in 83 counties; ${collected.unplaced} with no usable county.`);
    if (args["dry-run"]) {
      console.log("Dry run: nothing written.");
      return;
    }
    const snapshot = {
      provenance: {
        source_name: "EPA Enforcement and Compliance History Online (ECHO), ECHO Exporter bulk file",
        source_url: "https://echo.epa.gov/tools/data-downloads",
        source_file_modified: isoDate(source.modified),
        ingested_at: now,
        ingest_script: "scripts/refresh-epa-echo.mjs",
        michigan_county_registry: "src/data/census-geographies.ts",
        michigan_county_registry_size: 83,
        counties_covered: 83,
        value_label: "VERIFIED",
        populated: true,
        pending_reason: null,
        notes:
          "Active facilities only (FAC_ACTIVE_FLAG=Y). Noncompliance = facilities with 1+ quarters in noncompliance in the last 12 quarters (3 years); formal enforcement = facilities with a formal action in the last 5 years. Counties come from the county name in EPA's facility record, or its FIPS code when the name is blank or unrecognized. EPA reports that Michigan Clean Air Act data in ECHO is current only as of December 5, 2024.",
      },
      counties,
    };
    writeFileSync(out, JSON.stringify(snapshot, null, 2) + "\n");
    console.log(`Wrote ${out}`);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((err) => {
    console.error(err);
    process.exit(1);
  });
}
