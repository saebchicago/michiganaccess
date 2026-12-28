#!/usr/bin/env node
/**
 * Refresh `src/data/acs-sdoh-county.generated.json` (data) and
 * `src/data/acs-sdoh-county.ts` (typed shim): a bundle of county-level
 * social-determinant measures from the U.S. Census American Community
 * Survey 5-Year detail tables, all 83 Michigan counties.
 *
 * One script, one payload, many measures. Each measure is a ratio of two
 * Census-published counts for the county (numerator / universe), so every
 * value is VERIFIED - a direct tabulation, not a model. The counts that
 * make each ratio are declared per measure in MEASURES below and echoed
 * into provenance so the arithmetic is auditable.
 *
 *   Source   Census ACS 5-Year table-based Summary File on www2.census.gov
 *            (same estimates as the API, no key; see lib/acs-summary-file.mjs)
 *   Tables   B17001 (poverty), B17020 (poverty by age), B25070 (rent as %
 *            of income), B25091 (owner costs as % of income), B08201
 *            (vehicles by household), B08303 (travel time to work),
 *            B15003 (educational attainment 25+), C16002 (household
 *            language / limited English), B25014 (occupants per room),
 *            B25003 (tenure)
 *
 * Deliberately NOT here: an uninsured measure. B27010's no-coverage cells
 * are age-nested and easy to mis-index; the platform already ships an
 * uninsured rate from County Health Rankings (SAHIE) and the S2701 subject
 * table is the cleaner source for a follow-up.
 *
 * Margins of error are not propagated through the ratios; the payload
 * carries estimates only and says so in provenance.
 *
 * A failed fetch is always fatal and leaves the committed data untouched.
 *
 * Run with --apply to write both files; without --apply it prints a
 * summary.
 */
import { writeFile, readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { writeManifest } from "./lib/ingest-manifest.mjs";
import { fetchCountyVariables, summaryFileBase } from "./lib/acs-summary-file.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
const projectRoot = path.resolve(here, "..");
const registryPath = path.join(projectRoot, "src/data/census-geographies.ts");
const outJsonPath = path.join(projectRoot, "src/data/acs-sdoh-county.generated.json");
const outTsPath = path.join(projectRoot, "src/data/acs-sdoh-county.ts");

const APPLY = process.argv.includes("--apply");

const ACS_VINTAGE = 2024; // 2020-2024 5-Year release
const ACS_WINDOW = `${ACS_VINTAGE - 4}-${ACS_VINTAGE}`;
const ACS_BASE = summaryFileBase(ACS_VINTAGE);
const ACS_DATASET = `${ACS_VINTAGE}/acs/acs5`;
const SOURCE_LANDING = "https://www.census.gov/programs-surveys/acs/data.html";
const tableUrl = (t) => `https://data.census.gov/table/ACSDT5Y${ACS_VINTAGE}.${t}`;

const v = (table, n) => `${table}_${String(n).padStart(3, "0")}E`;
const range = (table, from, to) => {
  const out = [];
  for (let i = from; i <= to; i++) out.push(v(table, i));
  return out;
};

/**
 * Every measure: percent = sum(numerator) / (sum(universe) - sum(excluded)) * 100.
 * `excluded` removes "not computed" cells from the universe so the share is
 * of households for which the ratio exists, matching how Census presents
 * these tables.
 */
const MEASURES = [
  {
    id: "povertyPct",
    label: "Population below the poverty line",
    tables: ["B17001"],
    numerator: [v("B17001", 2)],
    universe: [v("B17001", 1)],
    universeLabel: "Population for whom poverty status is determined",
  },
  {
    id: "childPovertyPct",
    label: "Children under 18 below the poverty line",
    tables: ["B17020"],
    numerator: range("B17020", 3, 5),
    universe: [...range("B17020", 3, 5), ...range("B17020", 11, 13)],
    universeLabel: "Children under 18 for whom poverty status is determined",
  },
  {
    id: "rentBurden30Pct",
    label: "Renter households paying 30% or more of income on rent",
    tables: ["B25070"],
    numerator: range("B25070", 7, 10),
    universe: [v("B25070", 1)],
    excluded: [v("B25070", 11)],
    universeLabel: "Renter-occupied units with rent burden computed",
  },
  {
    id: "ownerCostBurden30Pct",
    label: "Owner households paying 30% or more of income on housing",
    tables: ["B25091"],
    numerator: [...range("B25091", 8, 11), ...range("B25091", 19, 22)],
    universe: [v("B25091", 1)],
    excluded: [v("B25091", 12), v("B25091", 23)],
    universeLabel: "Owner-occupied units with cost burden computed",
  },
  {
    id: "noVehicleHouseholdsPct",
    label: "Households with no vehicle available",
    tables: ["B08201"],
    numerator: [v("B08201", 2)],
    universe: [v("B08201", 1)],
    universeLabel: "Households",
  },
  {
    id: "longCommute45Pct",
    label: "Workers commuting 45 minutes or more",
    tables: ["B08303"],
    numerator: range("B08303", 11, 13),
    universe: [v("B08303", 1)],
    universeLabel: "Workers 16+ who did not work from home",
  },
  {
    id: "noHsDiplomaPct",
    label: "Adults 25+ without a high school diploma or GED",
    tables: ["B15003"],
    numerator: range("B15003", 2, 16),
    universe: [v("B15003", 1)],
    universeLabel: "Population 25 years and over",
  },
  {
    id: "bachelorsPlusPct",
    label: "Adults 25+ with a bachelor's degree or higher",
    tables: ["B15003"],
    numerator: range("B15003", 22, 25),
    universe: [v("B15003", 1)],
    universeLabel: "Population 25 years and over",
  },
  {
    id: "limitedEnglishHouseholdsPct",
    label: "Limited-English-speaking households",
    tables: ["C16002"],
    numerator: [v("C16002", 4), v("C16002", 7), v("C16002", 10), v("C16002", 13)],
    universe: [v("C16002", 1)],
    universeLabel: "Households",
  },
  {
    id: "crowdedHouseholdsPct",
    label: "Households with more than one occupant per room",
    tables: ["B25014"],
    numerator: [...range("B25014", 5, 7), ...range("B25014", 11, 13)],
    universe: [v("B25014", 1)],
    universeLabel: "Occupied housing units",
  },
  {
    id: "renterHouseholdsPct",
    label: "Renter-occupied share of households",
    tables: ["B25003"],
    numerator: [v("B25003", 3)],
    universe: [v("B25003", 1)],
    universeLabel: "Occupied housing units",
  },
];

/** Every distinct Census variable the measures use. */
const ALL_VARIABLES = [...new Set(MEASURES.flatMap((m) => [...m.numerator, ...m.universe, ...(m.excluded ?? [])]))];

async function loadMiCountyFips() {
  const src = await readFile(registryPath, "utf8");
  const start = src.indexOf("MI_COUNTY_FIPS");
  if (start < 0) throw new Error("MI_COUNTY_FIPS not found");
  const open = src.indexOf("{", start);
  const close = src.indexOf("}", open);
  const body = src.slice(open + 1, close);
  const fips = new Map();
  const re = /(?:"([^"]+)"|(\b[A-Z][\w. ]*))\s*:\s*"(\d{3})"/g;
  let m;
  while ((m = re.exec(body)) !== null) fips.set(`26${m[3]}`, (m[1] ?? m[2]).trim());
  if (fips.size === 0) throw new Error("No MI county FIPS parsed");
  return fips;
}

const manifestEntries = [];
const BUILD_ID = `refresh-acs-sdoh-county-${new Date().toISOString().replace(/[:.]/g, "-")}`;

const sum = (cells, vars) => {
  let s = 0;
  for (const c of vars) {
    const n = cells.get(c);
    if (n === null || n === undefined) return null;
    s += n;
  }
  return s;
};

function computeValues(cells) {
  const values = {};
  for (const m of MEASURES) {
    const num = sum(cells, m.numerator);
    const uni = sum(cells, m.universe);
    const exc = m.excluded ? sum(cells, m.excluded) : 0;
    if (num === null || uni === null || exc === null) {
      values[m.id] = null;
      continue;
    }
    const denom = uni - exc;
    if (denom <= 0 || num > denom) {
      throw new Error(`Sanity: ${m.id} numerator ${num} vs denominator ${denom}`);
    }
    values[m.id] = Math.round((num / denom) * 1000) / 10;
  }
  return values;
}

function buildPopulatedCounties(miFips, byFips) {
  const records = [];
  const missing = [];
  for (const [fips, name] of [...miFips.entries()].sort()) {
    const cells = byFips.get(fips);
    if (!cells) {
      missing.push(`${name} (${fips})`);
      continue;
    }
    records.push({ countyFips: fips, countyName: name, status: "populated", values: computeValues(cells), pendingReason: null });
  }
  return { records, missing };
}

function buildProvenance(ingestedAt) {
  const tables = [...new Set(MEASURES.flatMap((m) => m.tables))].sort();
  return {
    source_name: `U.S. Census Bureau ACS 5-Year (${ACS_WINDOW}), county SDOH bundle`,
    source_url: SOURCE_LANDING,
    api_base: ACS_BASE,
    dataset: ACS_DATASET,
    vintage_window: ACS_WINDOW,
    tables,
    table_urls: Object.fromEntries(tables.map((t) => [t, tableUrl(t)])),
    measure_count: MEASURES.length,
    ingested_at: ingestedAt,
    ingest_script: "scripts/refresh-acs-sdoh-county.mjs",
    michigan_county_registry: "src/data/census-geographies.ts",
    michigan_county_registry_size: 83,
    value_label: "VERIFIED",
    populated: true,
    pending_reason: null,
    notes:
      "Each measure is numerator / (universe - not-computed cells) * 100 from Census-published county counts; the exact variables are listed per measure. Values are direct tabulations (VERIFIED). Margins of error are not propagated through the ratios; this payload carries estimates only. Negative Census sentinels (suppressed or unavailable estimates) become null, never zero. Read from the Census table-based Summary File, which needs no API key. The broadband subscription file (acs-broadband-county) is a separate ingest and may sit on an older ACS window.",
  };
}

function buildTsShim() {
  const idUnion = MEASURES.map((m) => `  | "${m.id}"`).join("\n");
  return `/**
 * Typed accessor for the ACS 5-Year county SDOH bundle. The JSON payload
 * lives in acs-sdoh-county.generated.json so the fixture is diffable and the
 * vintage can be read at build time without touching this shim.
 * Regenerated by scripts/refresh-acs-sdoh-county.mjs; do not hand-edit.
 */
import raw from "./acs-sdoh-county.generated.json";

export type AcsSdohMeasureId =
${idUnion};

export interface AcsSdohMeasure {
  id: AcsSdohMeasureId;
  label: string;
  tables: string[];
  numerator: string[];
  universe: string[];
  excluded: string[];
  universeLabel: string;
  unit: "percent";
  value_label: "VERIFIED";
}

export interface AcsSdohCountyRecord {
  countyFips: string;
  countyName: string;
  /** "populated" when Census values are present; "pending-ci" when the
   * ingest has not run yet. */
  status: "populated" | "pending-ci";
  /** Percent (one decimal) per measure, or null when Census suppressed it. */
  values: Record<AcsSdohMeasureId, number | null>;
  pendingReason: string | null;
}

export interface AcsSdohCountyProvenance {
  source_name: string;
  source_url: string;
  api_base: string;
  dataset: string;
  vintage_window: string;
  tables: string[];
  table_urls: Record<string, string>;
  measure_count: number;
  ingested_at: string;
  ingest_script: string;
  michigan_county_registry: string;
  michigan_county_registry_size: number;
  value_label: "VERIFIED" | "PENDING";
  populated: boolean;
  pending_reason: string | null;
  notes: string;
}

interface Payload {
  provenance: AcsSdohCountyProvenance;
  measures: AcsSdohMeasure[];
  counties: AcsSdohCountyRecord[];
}

const payload = raw as Payload;

export const ACS_SDOH_COUNTY_PROVENANCE: AcsSdohCountyProvenance = payload.provenance;
export const ACS_SDOH_MEASURES: readonly AcsSdohMeasure[] = payload.measures;
export const ACS_SDOH_COUNTY_RECORDS: readonly AcsSdohCountyRecord[] = payload.counties;

const BY_FIPS = new Map<string, AcsSdohCountyRecord>(
  payload.counties.map((c) => [c.countyFips, c]),
);
const BY_NAME = new Map<string, AcsSdohCountyRecord>(
  payload.counties.map((c) => [c.countyName, c]),
);

export function getAcsSdohForCountyFips(fips: string): AcsSdohCountyRecord | null {
  return BY_FIPS.get(fips) ?? null;
}

export function getAcsSdohForCountyName(name: string): AcsSdohCountyRecord | null {
  return BY_NAME.get(name.replace(/\\s+County$/i, "").trim()) ?? null;
}

/** One measure for one county, or null when pending or suppressed. */
export function getAcsSdohValue(
  countyName: string,
  measureId: AcsSdohMeasureId,
): number | null {
  const rec = getAcsSdohForCountyName(countyName);
  if (!rec || rec.status !== "populated") return null;
  return rec.values[measureId] ?? null;
}

/** True iff every county carries Census values. */
export const ACS_SDOH_IS_POPULATED = true;
`;
}

async function main() {
  const miFips = await loadMiCountyFips();
  console.log(`[refresh-acs-sdoh-county] MI counties in registry: ${miFips.size}; measures: ${MEASURES.length}; variables: ${ALL_VARIABLES.length}`);

  const byFips = await fetchCountyVariables({
    vintage: ACS_VINTAGE,
    vars: ALL_VARIABLES,
    stateFips: "26",
    sourcePrefix: "census-acs5-sdoh-county",
    entries: manifestEntries,
  });
  const { records, missing } = buildPopulatedCounties(miFips, byFips);
  if (missing.length > 0) throw new Error(`ACS returned no rows for ${missing.length} counties: ${missing.join(", ")}`);

  if (records.length !== 83) throw new Error(`Sanity: county count ${records.length} != 83.`);
  for (const r of records) {
    for (const [id, val] of Object.entries(r.values)) {
      if (val !== null && (val < 0 || val > 100)) throw new Error(`Sanity: ${id} ${val} for ${r.countyName} outside [0, 100].`);
    }
  }
  console.log("[refresh-acs-sdoh-county] first 3 counties:");
  for (const r of records.slice(0, 3)) {
    console.log(`  ${r.countyFips} ${r.countyName}  poverty=${r.values.povertyPct}%  rentBurden=${r.values.rentBurden30Pct}%  noVehicle=${r.values.noVehicleHouseholdsPct}%`);
  }

  const payload = {
    provenance: buildProvenance(new Date().toISOString()),
    measures: MEASURES.map((m) => ({
      id: m.id,
      label: m.label,
      tables: m.tables,
      numerator: m.numerator,
      universe: m.universe,
      excluded: m.excluded ?? [],
      universeLabel: m.universeLabel,
      unit: "percent",
      value_label: "VERIFIED",
    })),
    counties: records,
  };
  const shim = buildTsShim();

  if (!APPLY) {
    console.log(`\n[refresh-acs-sdoh-county] dry-run. Re-run with --apply to write ${path.relative(projectRoot, outJsonPath)} + ${path.relative(projectRoot, outTsPath)}.`);
    return;
  }
  await writeFile(outJsonPath, JSON.stringify(payload, null, 2) + "\n", "utf8");
  await writeFile(outTsPath, shim, "utf8");
  console.log(`\n[refresh-acs-sdoh-county] wrote ${path.relative(projectRoot, outJsonPath)} (${records.length} counties) and ${path.relative(projectRoot, outTsPath)}.`);

  if (manifestEntries.length > 0) {
    const manifestPath = await writeManifest({ projectRoot, buildId: BUILD_ID, entries: manifestEntries });
    console.log(`  archival manifest: ${path.relative(projectRoot, manifestPath)}`);
  }
}

main().catch(async (err) => {
  console.error("[refresh-acs-sdoh-county] failed:", err);
  if (manifestEntries.length > 0) {
    try {
      const manifestPath = await writeManifest({ projectRoot, buildId: BUILD_ID, entries: manifestEntries });
      console.error(`[refresh-acs-sdoh-county] archival manifest written despite failure: ${path.relative(projectRoot, manifestPath)}`);
    } catch (manifestErr) {
      console.error("[refresh-acs-sdoh-county] also failed to write archival manifest:", manifestErr.message);
    }
  }
  process.exit(1);
});
