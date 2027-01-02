// netlify/functions/census-acs-proxy.mjs
//
// Ported from supabase/functions/census-acs-proxy (proxy version 3.0). Same
// table allowlist, geography builder, sentinel handling, strict
// content-type checks, "no partial success" rule and response shape.
//
// Hard rules kept from the original:
//   - CENSUS_API_KEY is REQUIRED; missing key -> 500, never a keyless call.
//   - every upstream response is content-type-checked before parsing; a
//     non-JSON body is a 502 with the upstream status and a short snippet.
//   - if any requested table fails, the whole response is a 502.
//
// Changes: CORS limited to accessmi.org; year, dataset, geoType, geoFips and
// tables are validated before they reach the upstream URL (the original
// interpolated them unchecked); tables are fetched in parallel with
// timeouts so the function fits Netlify's execution limit; responses are
// size-capped; exception text is not returned.

import { json } from "./_shared/http.mjs";
import { CENSUS_HOSTS, ESTIMATE_SENTINEL_REASONS, INVALID_KEY_HINT, MOE_SENTINEL_REASONS, isInvalidKeyBody } from "./_shared/census.mjs";
import { cacheHeaders, fetchAllowed, guardGet, ttlCache } from "./_shared/upstream.mjs";

const PROXY_VERSION = "3.0-netlify";

export const TABLE_VARIABLES = {
  B01001: ["B01001_001E", "B01001_002E", "B01001_026E", "B01001_001M"],
  B02001: [
    "B02001_001E", "B02001_002E", "B02001_003E", "B02001_004E", "B02001_005E", "B02001_006E", "B02001_007E", "B02001_008E",
    "B02001_001M", "B02001_002M", "B02001_003M", "B02001_004M", "B02001_005M", "B02001_006M", "B02001_007M", "B02001_008M",
  ],
  B03003: ["B03003_001E", "B03003_002E", "B03003_003E", "B03003_001M", "B03003_002M", "B03003_003M"],
  B19013: ["B19013_001E", "B19013_001M"],
  B17001: ["B17001_001E", "B17001_002E", "B17001_001M", "B17001_002M"],
  B23025: [
    "B23025_001E", "B23025_002E", "B23025_003E", "B23025_004E", "B23025_005E", "B23025_007E",
    "B23025_001M", "B23025_002M", "B23025_003M", "B23025_004M", "B23025_005M", "B23025_007M",
  ],
  B25064: ["B25064_001E", "B25064_001M"],
  B25001: ["B25001_001E", "B25001_001M"],
  B25003: ["B25003_001E", "B25003_002E", "B25003_003E", "B25003_001M", "B25003_002M", "B25003_003M"],
  B15003: [
    "B15003_001E", "B15003_017E", "B15003_021E", "B15003_022E", "B15003_023E", "B15003_024E", "B15003_025E",
    "B15003_001M", "B15003_017M", "B15003_021M", "B15003_022M", "B15003_023M", "B15003_024M", "B15003_025M",
  ],
  B27001: ["B27001_001E", "B27001_001M"],
  B08301: [
    "B08301_001E", "B08301_002E", "B08301_010E", "B08301_019E", "B08301_021E",
    "B08301_001M", "B08301_002M", "B08301_010M", "B08301_019M", "B08301_021M",
  ],
  B16001: ["B16001_001E", "B16001_002E", "B16001_003E", "B16001_001M", "B16001_002M", "B16001_003M"],
  B25070: ["B25070_001E", "B25070_007E", "B25070_008E", "B25070_009E", "B25070_010E"],
};

export const DATASETS = new Set(["acs/acs5", "acs/acs1"]);
const GEO_TYPES = new Set(["state", "county", "place", "tract", "zcta"]);

export function buildGeoStr(geoType, geoFips) {
  const stateFips = "26";
  switch (geoType) {
    case "state":
      return `for=state:${stateFips}`;
    case "county":
      return geoFips ? `for=county:${geoFips}&in=state:${stateFips}` : `for=county:*&in=state:${stateFips}`;
    case "place":
      return `for=place:${geoFips}&in=state:${stateFips}`;
    case "tract":
      if (geoFips.includes(":")) {
        const [c, t] = geoFips.split(":");
        return `for=tract:${t}&in=state:${stateFips}+county:${c}`;
      }
      return `for=tract:*&in=state:${stateFips}+county:${geoFips}`;
    case "zcta":
      return `for=zip%20code%20tabulation%20area:${geoFips}&in=state:${stateFips}`;
    default:
      return `for=county:*&in=state:${stateFips}`;
  }
}

export function parseCensusCell(header, val) {
  if (val === null || val === undefined || val === "") return { value: null, note: "Missing from Census response" };
  if (isNaN(Number(val))) return { value: val };
  const n = Number(val);
  const isMoe = /M$/.test(header);
  if (isMoe && n === -555555555) return { value: 0 };
  const reasons = isMoe ? { ...MOE_SENTINEL_REASONS, ...ESTIMATE_SENTINEL_REASONS } : ESTIMATE_SENTINEL_REASONS;
  if (n in reasons) return { value: null, note: reasons[n] };
  if (n <= -222222222) return { value: null, note: "Unrecognized Census error code" };
  return { value: n };
}

/** Validates query parameters. Returns { ok, ... } or { ok: false, error }. */
export function parseQuery(sp) {
  const rawTables = (sp.get("tables") ?? "").split(",").map((t) => t.trim()).filter(Boolean);
  const tables = [...new Set(rawTables)];
  const geoType = sp.get("geoType") ?? "county";
  const geoFips = sp.get("geoFips") ?? "";
  const year = sp.get("year") ?? "2024";
  const dataset = sp.get("dataset") ?? "acs/acs5";
  if (tables.length === 0) return { ok: false, error: "Missing 'tables' parameter" };
  if (tables.length > Object.keys(TABLE_VARIABLES).length) return { ok: false, error: "Too many tables requested" };
  if (!tables.every((t) => /^[A-Z]\d{5}$/.test(t))) return { ok: false, error: "Malformed table id" };
  if (!GEO_TYPES.has(geoType)) return { ok: false, error: "Unknown geoType" };
  if (!/^[0-9]{0,12}(:[0-9]{1,12})?$/.test(geoFips)) return { ok: false, error: "Malformed geoFips" };
  if (!/^20\d{2}$/.test(year)) return { ok: false, error: "Malformed year" };
  if (!DATASETS.has(dataset)) return { ok: false, error: "Unknown dataset" };
  return { ok: true, tables, geoType, geoFips, year, dataset };
}

async function readJsonStrict(r) {
  const bodyText = r.text();
  if (!r.ok || !r.contentType.toLowerCase().includes("application/json")) {
    return { ok: false, status: r.status, contentType: r.contentType, bodySnippet: bodyText.slice(0, 200) };
  }
  try {
    return { ok: true, data: JSON.parse(bodyText) };
  } catch {
    return {
      ok: false,
      status: r.status,
      contentType: r.contentType,
      bodySnippet: `JSON parse failed | body: ${bodyText.slice(0, 160)}`,
    };
  }
}

const cache = ttlCache(60 * 60 * 1000);

async function fetchTable(table, q, censusKey, fetchImpl) {
  const cacheKey = `${q.dataset}:${q.year}:${table}:${q.geoType}:${q.geoFips}`;
  const cached = cache.get(cacheKey);
  if (cached) return { result: cached };

  const vars = TABLE_VARIABLES[table];
  if (!vars) {
    return {
      error: {
        table,
        upstreamStatus: 0,
        contentType: "",
        bodySnippet: `Table '${table}' is not in the allowlist (TABLE_VARIABLES). Add the expected variables before requesting it from the client.`,
      },
    };
  }

  const geoStr = buildGeoStr(q.geoType, q.geoFips);
  const allData = {};
  const notes = {};
  let geoName = "";
  for (let i = 0; i < vars.length; i += 48) {
    const chunk = vars.slice(i, i + 48);
    const apiUrl =
      `https://api.census.gov/data/${q.year}/${q.dataset}` +
      `?get=${["NAME", ...chunk].join(",")}&${geoStr}&key=${encodeURIComponent(censusKey)}`;
    let r;
    try {
      r = await fetchAllowed(apiUrl, { allowedHosts: CENSUS_HOSTS, timeoutMs: 7000, fetchImpl });
    } catch (err) {
      return { error: { table, upstreamStatus: 0, contentType: "", bodySnippet: err?.message ?? "Upstream request failed" } };
    }
    const parsed = await readJsonStrict(r);
    if (!parsed.ok) {
      if (isInvalidKeyBody(parsed.bodySnippet)) return { invalidKey: true };
      return { error: { table, upstreamStatus: parsed.status, contentType: parsed.contentType, bodySnippet: parsed.bodySnippet } };
    }
    const data = parsed.data;
    if (!Array.isArray(data) || data.length < 2) {
      return {
        error: {
          table,
          upstreamStatus: r.status,
          contentType: r.contentType,
          bodySnippet: `Census response was JSON but not the expected array-of-arrays shape (length=${Array.isArray(data) ? data.length : "non-array"}).`,
        },
      };
    }
    const headers = data[0];
    if (data.length === 2) {
      const row = data[1];
      geoName = row[0] || geoName;
      for (let j = 1; j < headers.length; j++) {
        if (headers[j] === "state" || headers[j] === "county") continue;
        const cell = parseCensusCell(headers[j], row[j]);
        allData[headers[j]] = cell.value;
        if (cell.note) notes[headers[j]] = cell.note;
      }
    } else {
      allData._multi = data.slice(1).map((row, rowIdx) => {
        const obj = {};
        for (let j = 0; j < headers.length; j++) {
          const cell = parseCensusCell(headers[j], row[j]);
          obj[headers[j]] = cell.value;
          if (cell.note) notes[`${rowIdx}:${headers[j]}`] = cell.note;
        }
        return obj;
      });
    }
  }
  const result = { name: geoName, variables: allData };
  if (Object.keys(notes).length > 0) result.notes = notes;
  cache.set(cacheKey, result);
  return { result };
}

export async function handle(req, deps = {}) {
  const env = deps.env ?? process.env;
  const g = guardGet(req, env);
  if (g.response) return g.response;
  const { cors } = g;

  const censusKey = env.CENSUS_API_KEY;
  if (!censusKey) {
    return json(
      500,
      {
        error: "CENSUS_API_KEY is not configured",
        proxyVersion: PROXY_VERSION,
        hint: "Set CENSUS_API_KEY in the Netlify site's environment variables. Anonymous requests are rate-limited by the Census API and break this proxy.",
      },
      cors,
    );
  }

  const q = parseQuery(new URL(req.url).searchParams);
  if (!q.ok) return json(400, { error: q.error }, cors);

  const outcomes = await Promise.all(q.tables.map((t) => fetchTable(t, q, censusKey, deps.fetch)));
  if (outcomes.some((o) => o.invalidKey)) {
    return json(502, { error: "CENSUS_API_KEY is invalid or expired", proxyVersion: PROXY_VERSION, hint: INVALID_KEY_HINT }, cors);
  }
  const tableErrors = outcomes.filter((o) => o.error).map((o) => o.error);
  const meta = { proxyVersion: PROXY_VERSION, year: Number(q.year), dataset: q.dataset, geoType: q.geoType, geoFips: q.geoFips };
  if (tableErrors.length > 0) {
    // Failing loudly: a partial response would let the client paper over
    // the gap with defaults.
    console.error(`census-acs-proxy: ${tableErrors.length} table(s) failed upstream`);
    return json(502, { error: "Census upstream returned an error for at least one table", ...meta, tableErrors }, cors);
  }
  const tables = {};
  q.tables.forEach((t, i) => {
    tables[t] = outcomes[i].result;
  });
  return json(200, { ...meta, tables, source: "U.S. Census Bureau ACS" }, { ...cors, ...cacheHeaders(3600) });
}

export default (req) => handle(req);
