#!/usr/bin/env node
/**
 * Map coordinates for verified facilities whose source publishes none.
 *
 * CMS Hospital General Information has street addresses but no latitude or
 * longitude, so every hospital in src/data/verifiedHealthFacilities.json
 * arrives without coordinates. This script sends those addresses to the
 * U.S. Census Bureau Geocoder (batch address endpoint, no key) and writes
 * src/data/facilityCoordinates.generated.json, keyed by facility id.
 *
 * Only a "Match" is kept. A "Tie" or "No_Match" leaves the facility without
 * coordinates: it still counts everywhere, it just has no map pin. Census
 * coordinates are interpolated along address ranges, so they are MODELED
 * positions, not surveyed ones. HRSA sites keep their own published points.
 *
 * Usage:
 *   node scripts/build-facility-coordinates.mjs            # write the file
 *   node scripts/build-facility-coordinates.mjs --check    # fail if stale
 *
 * Run after scripts/build-facility-dataset.mjs whenever the extract changes.
 */
import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, "..");
const SOURCE = path.join(root, "src/data/verifiedHealthFacilities.json");
const OUT = path.join(root, "src/data/facilityCoordinates.generated.json");

const ENDPOINT = "https://geocoding.geo.census.gov/geocoder/locations/addressbatch";
const BENCHMARK = "Public_AR_Current";
const CHECK = process.argv.includes("--check");

const csvCell = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;

/** Parse one line of the geocoder's quoted CSV. */
function parseLine(line) {
  const out = [];
  let cur = "";
  let quoted = false;
  for (let i = 0; i < line.length; i++) {
    const c = line[i];
    if (quoted) {
      if (c === '"' && line[i + 1] === '"') {
        cur += '"';
        i++;
      } else if (c === '"') quoted = false;
      else cur += c;
    } else if (c === '"') quoted = true;
    else if (c === ",") {
      out.push(cur);
      cur = "";
    } else cur += c;
  }
  out.push(cur);
  return out;
}

const { facilities } = JSON.parse(await readFile(SOURCE, "utf8"));
const missing = facilities.filter(
  (f) => (f.lat == null || f.lng == null) && f.address && f.city,
);

if (CHECK) {
  const current = JSON.parse(await readFile(OUT, "utf8"));
  const known = new Set([
    ...Object.keys(current.coordinates),
    ...current.provenance.unmatched_ids,
  ]);
  const stale = missing.filter((f) => !known.has(f.id));
  if (stale.length) {
    console.error(
      `[facility-coordinates] ${stale.length} facility(s) without coordinates were never geocoded; run the script.`,
    );
    process.exit(1);
  }
  console.log(`[facility-coordinates] ok - ${missing.length} address(es) accounted for.`);
  process.exit(0);
}

const ids = missing.map((_, i) => `r${i}`);
const csv = missing
  .map((f, i) =>
    [ids[i], f.address, f.city, "MI", (f.zip ?? "").slice(0, 5)].map(csvCell).join(","),
  )
  .join("\n");

const form = new FormData();
form.append("benchmark", BENCHMARK);
form.append("addressFile", new Blob([csv], { type: "text/csv" }), "addresses.csv");

const res = await fetch(ENDPOINT, { method: "POST", body: form });
if (!res.ok) {
  console.error(`[facility-coordinates] geocoder answered ${res.status}`);
  process.exit(1);
}
const body = await res.text();

const byRow = new Map();
for (const line of body.split(/\r?\n/)) {
  if (!line.trim()) continue;
  const cells = parseLine(line);
  byRow.set(cells[0], cells);
}

// An HTTP 200 can still carry an error page or a cut-off file. Every row sent
// must come back with a recognized status, or nothing is written: otherwise a
// bad response would read as "no matches" and erase every hospital pin.
const STATUSES = new Set(["Match", "No_Match", "Tie"]);
const incomplete = ids.filter((id) => !STATUSES.has(byRow.get(id)?.[2]));
if (incomplete.length) {
  console.error(
    `[facility-coordinates] response incomplete or malformed: ${incomplete.length} of ${ids.length} row(s) lack a recognized status. Existing file left unchanged.`,
  );
  process.exit(1);
}

const coordinates = {};
const unmatched = [];
missing.forEach((f, i) => {
  const cells = byRow.get(ids[i]);
  if (!cells || cells[2] !== "Match" || !cells[5]) {
    unmatched.push(f.id);
    return;
  }
  const [lng, lat] = cells[5].split(",").map(Number);
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
    unmatched.push(f.id);
    return;
  }
  coordinates[f.id] = {
    lat: Math.round(lat * 1e6) / 1e6,
    lng: Math.round(lng * 1e6) / 1e6,
    match: cells[3] === "Exact" ? "exact" : "non_exact",
  };
});

// Every match must fall inside Michigan's bounding box.
const outside = Object.entries(coordinates).filter(
  ([, c]) => c.lat < 41.6 || c.lat > 48.4 || c.lng < -90.5 || c.lng > -82.1,
);
if (outside.length) {
  console.error(`[facility-coordinates] ${outside.length} match(es) fall outside Michigan: ${outside.map(([id]) => id).join(", ")}`);
  process.exit(1);
}

const result = {
  provenance: {
    source_name: "U.S. Census Bureau Geocoder, batch address endpoint",
    source_url: ENDPOINT,
    benchmark: BENCHMARK,
    value_label: "MODELED",
    method:
      "Street address from CMS Hospital General Information, matched to Census address ranges. Positions are interpolated along the street segment.",
    fetched_at: new Date().toISOString(),
    addresses_sent: missing.length,
    matched: Object.keys(coordinates).length,
    unmatched_ids: unmatched.sort(),
  },
  coordinates: Object.fromEntries(Object.entries(coordinates).sort(([a], [b]) => a.localeCompare(b))),
};

await writeFile(OUT, JSON.stringify(result, null, 2) + "\n");
console.log(
  `[facility-coordinates] ${result.provenance.matched} of ${missing.length} address(es) matched; ${unmatched.length} left without coordinates.`,
);
