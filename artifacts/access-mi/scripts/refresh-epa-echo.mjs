#!/usr/bin/env node
/**
 * Monthly EPA ECHO county snapshot.
 *
 * WHY
 * ---
 * The live proxy (netlify/functions/epa-echo-facilities.js, removed) called ECHO on
 * every page view. ECHO throttles shared cloud IPs, and from Netlify's
 * function hosts it answered HTTP 429 for every county on 2026-12-21. A
 * scheduled snapshot makes at most two calls per county per month, paced
 * well under ECHO's 300 requests/hour, and the site serves the result.
 *
 * WHAT
 * ----
 * For each of Michigan's 83 counties (census-geographies.ts):
 *   1. echo_rest_services.get_facilities  -> county summary counts + QueryID
 *   2. echo_rest_services.get_qid         -> first page of facility rows
 * Active facilities only (p_act=Y). Totals come from ECHO's summary, so they
 * are county-wide. The facility list keeps only rows with one or more
 * quarters in noncompliance, and says how many rows it was drawn from.
 *
 * ROLLING, FAIL-SAFE
 * -------------------
 * ECHO throttles cloud hosts hard (a 2026-12-21 GitHub run got HTTP 429 on
 * most calls even at one call every 13 s). So each run refreshes only the
 * counties with no data or the oldest data, up to --limit, and keeps the
 * previous record for any county ECHO refuses. Every county carries its own
 * fetchedAt, and provenance.ingested_at is the OLDEST county's date, so the
 * freshness registry flags the dataset if any county falls behind.
 * A run that refreshes no county writes nothing and exits 1.
 *
 * Usage:
 *   node scripts/refresh-epa-echo.mjs                  # 20 stalest counties
 *   node scripts/refresh-epa-echo.mjs --limit=40
 *   node scripts/refresh-epa-echo.mjs --counties=Bay,Kent --dry-run
 *   node scripts/refresh-epa-echo.mjs --out=/tmp/x.json  # write elsewhere
 */

import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(here, "..");
const OUT_DEFAULT = path.join(ROOT, "src/data/epa-echo-county.generated.json");
const REGISTRY = path.join(ROOT, "src/data/census-geographies.ts");

const BASE = "https://echodata.epa.gov/echo/echo_rest_services";
const PAGE_SIZE = 100;
const PACE_MS = Number(process.env.ECHO_PACE_MS ?? 30000);
const RETRY_WAITS_MS = [90000, 300000];
const DEFAULT_LIMIT = 20;
const TIMEOUT_MS = 30000;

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

/** Keep the fields the site renders, for rows with quarters in noncompliance. */
export function trimFacility(f) {
  const flag = (k) => f[k] === "Y";
  return {
    id: String(f.RegistryID ?? ""),
    name: String(f.FacName ?? ""),
    address: String(f.FacStreet ?? ""),
    city: String(f.FacCity ?? ""),
    programs: [
      ...(flag("AIRFlag") ? ["CAA"] : []),
      ...(flag("NPDESFlag") ? ["CWA"] : []),
      ...(flag("RCRAFlag") ? ["RCRA"] : []),
      ...(flag("SDWISFlag") ? ["SDWA"] : []),
    ],
    qtrsNoncompliance3yr: toCount(f.FacQtrsWithNC),
    formalActions5yr: toCount(f.FacFormalActionCount),
    triReporter: flag("TRIFlag"),
  };
}

/** Build one county record from the two ECHO responses. Exported for tests. */
export function buildCountyRecord(summaryResults, rows) {
  const total = toCount(summaryResults?.QueryRows);
  if (total === null) throw new Error("summary has no QueryRows");
  const noncompliant = (rows ?? [])
    .map(trimFacility)
    .filter((f) => (f.qtrsNoncompliance3yr ?? 0) > 0)
    .sort((a, b) => b.qtrsNoncompliance3yr - a.qtrsNoncompliance3yr)
    .slice(0, 10);
  return {
    summary: {
      total,
      caa: toCount(summaryResults.CAARows),
      cwa: toCount(summaryResults.CWARows),
      rcra: toCount(summaryResults.RCRRows),
      tri: toCount(summaryResults.TRIRows),
      noncompliance3yr: toCount(summaryResults.V3Rows),
      formalAction5yr: toCount(summaryResults.FEARows),
    },
    rowsSampled: (rows ?? []).length,
    noncompliant,
  };
}

let loggedFields = false;

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function getJson(url) {
  for (let attempt = 0; ; attempt++) {
    let res;
    try {
      res = await fetch(url, {
        headers: { Accept: "application/json", "User-Agent": "accessmi.org data refresh" },
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
    } catch (err) {
      if (attempt < RETRY_WAITS_MS.length) {
        await sleep(RETRY_WAITS_MS[attempt]);
        continue;
      }
      throw err;
    }
    if ((res.status === 429 || res.status >= 500) && attempt < RETRY_WAITS_MS.length) {
      console.warn(`  HTTP ${res.status}; waiting ${RETRY_WAITS_MS[attempt] / 1000}s`);
      await sleep(RETRY_WAITS_MS[attempt]);
      continue;
    }
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    if (data?.Results?.Error) {
      throw new Error(`ECHO error: ${data.Results.Error.ErrorMessage ?? "unknown"}`);
    }
    return data;
  }
}

async function fetchCounty(county) {
  const summary = (
    await getJson(
      `${BASE}.get_facilities?output=JSON&p_st=MI&p_co=${encodeURIComponent(county)}` +
        `&p_act=Y&responseset=${PAGE_SIZE}`,
    )
  ).Results;
  await sleep(PACE_MS);
  let rows = [];
  if (toCount(summary?.QueryRows) > 0) {
    if (!summary.QueryID) throw new Error("summary has no QueryID");
    const page = await getJson(
      `${BASE}.get_qid?output=JSON&qid=${encodeURIComponent(summary.QueryID)}&pageno=1`,
    );
    rows = page?.Results?.Facilities;
    if (!Array.isArray(rows)) throw new Error("page has no Facilities array");
    if (!loggedFields && rows[0]) {
      // ECHO's default columns omit some fields (program flags among them);
      // log what it returns so a qcolumns list can be pinned from evidence.
      console.log(`  row fields: ${Object.keys(rows[0]).join(",")}`);
      loggedFields = true;
    }
    await sleep(PACE_MS);
  }
  return buildCountyRecord(summary, rows);
}

/** Missing counties first, then oldest fetchedAt. Exported for tests. */
export function orderByStaleness(all, existing) {
  const at = (c) => existing?.[c]?.fetchedAt ?? "";
  return [...all].sort((a, b) => (at(a) < at(b) ? -1 : at(a) > at(b) ? 1 : 0));
}

/** Merge fresh records into the previous snapshot. Exported for tests. */
export function mergeSnapshot(previous, fresh, nowIso) {
  const counties = { ...(previous?.counties ?? {}) };
  for (const [c, rec] of Object.entries(fresh)) counties[c] = { ...rec, fetchedAt: nowIso };
  const dates = Object.values(counties).map((r) => r.fetchedAt).filter(Boolean).sort();
  return { counties, oldest: dates[0] ?? null, covered: Object.keys(counties).length };
}

function readExisting(file) {
  try {
    const d = JSON.parse(readFileSync(file, "utf8"));
    return d?.provenance?.populated ? d.counties : {};
  } catch {
    return {};
  }
}

async function main() {
  const all = readCountyNames(readFileSync(REGISTRY, "utf8"));
  if (all.length !== 83) throw new Error(`expected 83 counties, read ${all.length}`);
  const file = args.out ? path.resolve(String(args.out)) : OUT_DEFAULT;
  const existing = readExisting(args.base ? path.resolve(String(args.base)) : OUT_DEFAULT);

  let wanted;
  if (args.counties) {
    wanted = String(args.counties).split(",").map((s) => s.trim());
    for (const c of wanted) if (!all.includes(c)) throw new Error(`unknown county: ${c}`);
  } else {
    const limit = Number(args.limit ?? DEFAULT_LIMIT);
    wanted = orderByStaleness(all, existing).slice(0, limit);
  }

  const fresh = {};
  let streak = 0;
  for (const [i, county] of wanted.entries()) {
    try {
      fresh[county] = await fetchCounty(county);
      streak = 0;
      const s = fresh[county].summary;
      console.log(`${i + 1}/${wanted.length} ${county}: ${s.total} active, ${s.noncompliance3yr ?? "-"} in noncompliance`);
    } catch (err) {
      streak++;
      console.error(`${i + 1}/${wanted.length} ${county}: FAILED ${err.message} (previous record kept)`);
      if (streak >= 3) {
        console.error("Three consecutive counties failed; stopping early.");
        break;
      }
      await sleep(PACE_MS);
    }
  }

  const n = Object.keys(fresh).length;
  if (n === 0) {
    console.error("No county refreshed; writing nothing.");
    process.exit(1);
  }
  if (args["dry-run"]) {
    console.log(`\nDry run: ${n}/${wanted.length} counties fetched; nothing written.`);
    return;
  }

  const merged = mergeSnapshot({ counties: existing }, fresh, new Date().toISOString());
  const out = {
    provenance: {
      source_name: "EPA Enforcement and Compliance History Online (ECHO), All Media Programs facility search",
      source_url: "https://echo.epa.gov/tools/web-services",
      // Oldest county's fetch date, so the dataset reads as stale if any
      // county falls behind.
      ingested_at: merged.oldest,
      ingest_script: "scripts/refresh-epa-echo.mjs",
      michigan_county_registry: "src/data/census-geographies.ts",
      michigan_county_registry_size: 83,
      counties_covered: merged.covered,
      value_label: "VERIFIED",
      populated: true,
      pending_reason:
        merged.covered < 83
          ? `${83 - merged.covered} counties not yet fetched; they show as unavailable until a run reaches them.`
          : null,
      notes:
        "Active facilities only. Counts are ECHO's county-wide summary: noncompliance = facilities with 1+ quarters in noncompliance in the last 12 quarters (3 years); formal enforcement = facilities with a formal action in the last 5 years. The facility list is drawn from the first rows ECHO returns (rowsSampled), not every facility. Each county records its own fetchedAt.",
    },
    counties: Object.fromEntries(Object.entries(merged.counties).sort(([a], [b]) => a.localeCompare(b))),
  };
  writeFileSync(file, JSON.stringify(out, null, 2) + "\n");
  console.log(`\nRefreshed ${n} counties; ${merged.covered}/83 covered. Wrote ${file}`);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((err) => {
    console.error(err);
    process.exit(1);
  });
}
