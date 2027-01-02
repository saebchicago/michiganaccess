/**
 * Reads ACS 5-Year detail tables from the Census Bureau's table-based
 * Summary File: public pipe-delimited files on www2.census.gov, one per
 * table, with every published geography. They carry the same estimates and
 * margins of error as api.census.gov and need no API key, so a rejected or
 * missing key can no longer stop these refreshes.
 *
 * Column names differ from the API: file B28002_E007 is API B28002_007E.
 * Callers keep using API names, which data.census.gov also uses.
 */
import { fetchAndRecord } from "./ingest-manifest.mjs";

export const summaryFileBase = (vintage) =>
  `https://www2.census.gov/programs-surveys/acs/summary_file/${vintage}/table-based-SF/data/5YRData`;

/** "B28002_007E" -> "B28002_E007" */
const toFileColumn = (apiName) => {
  const m = /^([BC]\d{5}[A-Z]*)_(\d{3})([EM])$/.exec(apiName);
  if (!m) throw new Error(`Not an ACS variable name: ${apiName}`);
  return `${m[1]}_${m[3]}${m[2]}`;
};

/** Parse one table file. Returns Map<county fips, Map<API variable, number | null>>. */
export function parseCountyRows(text, vars, stateFips) {
  return parseGeoRows(text, vars, `0500000US${stateFips}`, "0500000US");
}

/**
 * Rows whose GEO_ID starts with `prefix`, keyed by the GEO_ID with `strip`
 * removed (county 0500000US, state 0400000US, ZCTA 860Z200US).
 */
export function parseGeoRows(text, vars, prefix, strip) {
  const headerEnd = text.indexOf("\n");
  const header = text.slice(0, headerEnd).trim().split("|");
  if (header[0] !== "GEO_ID") {
    throw new Error("Schema drift: summary file does not start with GEO_ID");
  }
  const cols = vars.map((name) => {
    const i = header.indexOf(toFileColumn(name));
    if (i < 0) throw new Error(`Schema drift: summary file missing ${toFileColumn(name)}`);
    return [name, i];
  });
  const out = new Map();
  // Files run to 120 MB nationally; walk to matching lines instead of splitting.
  let at = text.indexOf(`\n${prefix}`, headerEnd - 1);
  while (at >= 0) {
    const end = text.indexOf("\n", at + 1);
    const cells = text.slice(at + 1, end < 0 ? undefined : end).trim().split("|");
    const values = new Map();
    for (const [name, i] of cols) {
      const raw = cells[i];
      const n = raw === undefined || raw === "" ? NaN : Number(raw);
      // Census encodes suppressed or unavailable cells as negative sentinels.
      values.set(name, Number.isFinite(n) && n >= 0 ? n : null);
    }
    out.set(cells[0].slice(strip.length), values);
    at = end < 0 ? -1 : text.indexOf(`\n${prefix}`, end);
  }
  return out;
}

/** Fetch every table the variables need and merge them per county. */
export async function fetchCountyVariables({ vintage, vars, stateFips, sourcePrefix, entries }) {
  const byTable = new Map();
  for (const name of new Set(vars)) {
    const table = name.split("_")[0];
    byTable.set(table, [...(byTable.get(table) ?? []), name]);
  }
  const merged = new Map();
  for (const [table, names] of byTable) {
    const text = await fetchAndRecord({
      sourceId: `${sourcePrefix}-${table.toLowerCase()}`,
      url: `${summaryFileBase(vintage)}/acsdt5y${vintage}-${table.toLowerCase()}.dat`,
      headers: { "user-agent": "accessmi-data-refresh" },
      vintage: `${vintage - 4}-${vintage}`,
      minBytes: 1_000_000,
      entries,
    });
    const rows = parseCountyRows(text, names, stateFips);
    if (rows.size === 0) throw new Error(`${table}: no county rows for state ${stateFips}`);
    for (const [fips, cells] of rows) {
      const target = merged.get(fips) ?? new Map();
      for (const [k, val] of cells) target.set(k, val);
      merged.set(fips, target);
    }
  }
  return merged;
}
