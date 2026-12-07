// netlify/functions/dual-eligible-exposure.mjs
//
// Ported from supabase/functions/dual-eligible-exposure. Same model, same
// ACS vintage and variables, same refusal rules and response shape.
//
// Model (identical to src/data/dualEligibleExposureFallback.ts):
//   1. ACS B27010 (simultaneous Medicare + Medicaid) for every Michigan
//      county: acsDualEstimate = B27010_046E (35-64) + B27010_062E (65+).
//   2. county share = acsDualEstimate / sum(all county acsDualEstimate).
//   3. Allocate the statewide display range (MACPAC 2022 / KFF 2024-25,
//      335,000-405,000 dual-eligibles) to each county by that share.
//
// Hardening kept: CENSUS_API_KEY required (missing -> 500); upstream
// content-type-checked; non-200, non-JSON or suppressed values -> 502; never
// 200 with partial data (the client hook owns the labeled static fallback).
// Changes: CORS limited to accessmi.org; host allowlisted; size cap and
// timeout; exception text not returned.

import { json } from "./_shared/http.mjs";
import { CENSUS_HOSTS } from "./_shared/census.mjs";
import { cacheHeaders, fetchAllowed, guardGet, ttlCache } from "./_shared/upstream.mjs";

const FUNCTION_VERSION = "1.0";
const MI_STATE_FIPS = "26";
const ACS_YEAR = "2023";
const ACS_AGE_35_64_VAR = "B27010_046E";
const ACS_AGE_65_VAR = "B27010_062E";
export const DISPLAY_RANGE_LOW = 335_000;
export const DISPLAY_RANGE_HIGH = 405_000;

function slugify(county) {
  return county.toLowerCase().replace(/\s+/g, "-").replace(/\./g, "");
}

/** Pure allocation step. Returns { ok, data } or { ok: false, status, body }. */
export function allocate(rows) {
  const [, ...dataRows] = rows;
  const counties = dataRows.map((row) => {
    const age3564 = Number(row[1]);
    const age65 = Number(row[2]);
    return {
      county: String(row[0]).replace(/ County, Michigan$/, ""),
      fips: `${row[3]}${row[4]}`,
      age3564,
      age65,
      acsDualEstimate: age3564 + age65,
    };
  });
  const bad = counties.filter((c) => !Number.isFinite(c.acsDualEstimate) || c.age3564 < 0 || c.age65 < 0);
  if (counties.length === 0 || bad.length > 0) {
    return {
      ok: false,
      body: {
        error: "Census ACS returned suppressed or malformed county values",
        affected: bad.map((c) => c.county),
        countyCount: counties.length,
      },
    };
  }
  const total = counties.reduce((sum, c) => sum + c.acsDualEstimate, 0);
  if (total <= 0) return { ok: false, body: { error: "Census ACS county estimates summed to zero" } };
  return {
    ok: true,
    data: counties.map((c) => {
      const share = c.acsDualEstimate / total;
      return {
        county: c.county,
        slug: slugify(c.county),
        fips: c.fips,
        acsDualEstimate: c.acsDualEstimate,
        allocatedLow: Math.max(1, Math.round(DISPLAY_RANGE_LOW * share)),
        allocatedHigh: Math.max(1, Math.round(DISPLAY_RANGE_HIGH * share)),
      };
    }),
  };
}

const cache = ttlCache(60 * 60 * 1000);

export async function handle(req, deps = {}) {
  const env = deps.env ?? process.env;
  const g = guardGet(req, env);
  if (g.response) return g.response;
  const { cors } = g;

  const censusKey = env.CENSUS_API_KEY;
  if (!censusKey) {
    return json(500, { error: "CENSUS_API_KEY is not set on the dual-eligible-exposure function" }, cors);
  }
  const hit = cache.get("all");
  if (hit) return json(200, hit, { ...cors, ...cacheHeaders(3600) });

  const censusUrl =
    `https://api.census.gov/data/${ACS_YEAR}/acs/acs5` +
    `?get=NAME,${ACS_AGE_35_64_VAR},${ACS_AGE_65_VAR}` +
    `&for=county:*&in=state:${MI_STATE_FIPS}&key=${encodeURIComponent(censusKey)}`;

  let rows;
  try {
    const r = await fetchAllowed(censusUrl, { allowedHosts: CENSUS_HOSTS, timeoutMs: 9000, fetchImpl: deps.fetch });
    const bodyText = r.text();
    if (!r.ok) {
      return json(502, { error: `Census ACS returned HTTP ${r.status}`, contentType: r.contentType, bodySnippet: bodyText.slice(0, 200) }, cors);
    }
    if (!r.contentType.toLowerCase().includes("application/json")) {
      return json(
        502,
        { error: "Census ACS returned 200 but the body was not JSON", contentType: r.contentType, bodySnippet: bodyText.slice(0, 200) },
        cors,
      );
    }
    rows = JSON.parse(bodyText);
  } catch {
    console.error("dual-eligible-exposure: Census request failed");
    return json(502, { error: "Census ACS fetch failed" }, cors);
  }

  const result = allocate(rows);
  if (!result.ok) return json(502, result.body, cors);
  const payload = {
    data: result.data,
    version: FUNCTION_VERSION,
    acsYear: ACS_YEAR,
    countyCount: result.data.length,
    fetched_at: new Date().toISOString(),
  };
  cache.set("all", payload);
  return json(200, payload, { ...cors, ...cacheHeaders(3600) });
}

export default (req) => handle(req);
