// netlify/functions/chna-data-proxy.mjs
//
// Ported from supabase/functions/chna-data-proxy. Same sources (FEMA NRI
// tracts, EGLE PFAS, EGLE CSO, Census ACS tract transportation tables), the
// same retired-source answer for EJScreen, the same sentinel handling and
// response shapes ({ data, source, fetched_at } / { data, notes,
// acs_period, fetched_at }), and the same stale-cache fallback.
//
// Changes: CORS limited to accessmi.org; hosts allowlisted (redirects
// re-checked); responses size-capped; timeouts sized to Netlify's execution
// limit (one retry only when time allows); exception text not returned.

import { json } from "./_shared/http.mjs";
import { CENSUS_HOSTS, ESTIMATE_SENTINEL_REASONS, INVALID_KEY_HINT, MOE_SENTINEL_REASONS, isInvalidKeyBody } from "./_shared/census.mjs";
import { cacheHeaders, fetchAllowed, guardGet, ttlCache } from "./_shared/upstream.mjs";

// ACS 5-year vintage. Mirrors src/config/acsVintage.ts in the app; keep in step.
const ACS5_YEAR = 2024;
const ACS5_PERIOD = "2020-2024";

const SENTINELS = {
  ...Object.fromEntries(Object.entries(ESTIMATE_SENTINEL_REASONS).map(([k, v]) => [String(k), v])),
  ...Object.fromEntries(Object.entries(MOE_SENTINEL_REASONS).map(([k, v]) => [String(k), v])),
};

/** Replace sentinel cells with null and record why, keyed "row:column". -555555555 in a margin column means controlled, MOE 0. */
export function nullCensusSentinels(data) {
  const notes = {};
  if (!Array.isArray(data) || data.length < 2) return { rows: data, notes };
  const header = data[0];
  const rows = [header];
  for (let i = 1; i < data.length; i++) {
    rows.push(
      data[i].map((cell, j) => {
        if (cell === null || cell === undefined || cell === "") {
          if (/^B\d/.test(header[j] ?? "")) notes[`${i - 1}:${header[j]}`] = "Missing from Census response";
          return null;
        }
        const key = String(cell);
        if (key === "-555555555" && /M$/.test(header[j] ?? "")) return "0";
        const reason = SENTINELS[key];
        if (reason) {
          notes[`${i - 1}:${header[j]}`] = reason;
          return null;
        }
        return cell;
      }),
    );
  }
  return { rows, notes };
}

// Michigan FIPS and county filters for HFH service area
const MI_STATE_FIPS = "26";
const HFH_COUNTY_FIPS = ["163", "125", "099", "075"]; // Wayne, Oakland, Macomb, Jackson
const COUNTY_IN = HFH_COUNTY_FIPS.map((f) => `'${f}'`).join(",");

export const SOURCES = {
  nri: {
    url:
      `https://services.arcgis.com/XG15cJAlne2vxtgt/arcgis/rest/services/National_Risk_Index_Census_Tracts/FeatureServer/0/query` +
      `?where=STATEFIPS%3D%27${MI_STATE_FIPS}%27+AND+COUNTYFIPS+IN+(${encodeURIComponent(COUNTY_IN)})` +
      `&outFields=TRACTFIPS,COUNTY,RISK_SCORE,RISK_RATNG,SOVI_SCORE,RESL_SCORE` +
      `&returnGeometry=false&returnCentroid=true&outSR=4326&f=json&resultRecordCount=2000`,
    label: "FEMA National Risk Index (census tracts)",
  },
  pfas: {
    url:
      `https://services1.arcgis.com/FNjlrOFR0aGJ71Tg/arcgis/rest/services/Michigan_PFAS_Sites_and_Areas_of_Interest_PUBLIC_view/FeatureServer/1/query` +
      `?where=1%3D1&outFields=OBJECTID,Name,County,City,Type,SiteOrAoi` +
      `&returnGeometry=true&outSR=4326&f=json&resultRecordCount=2000`,
    label: "EGLE PFAS Sites and Areas of Interest",
  },
  cso: {
    url:
      `https://services1.arcgis.com/FNjlrOFR0aGJ71Tg/arcgis/rest/services/Surface_Waters_Impacted_By_Combined_Sewer_Overflows/FeatureServer/3/query` +
      `?where=1%3D1&outFields=OBJECTID,ReceivingWaters,OriginatingFacility` +
      `&returnGeometry=true&outSR=4326&f=json&resultRecordCount=2000`,
    label: "EGLE Surface Waters Impacted by Combined Sewer Overflows",
  },
};

const ARCGIS_HOSTS = ["services.arcgis.com", "services1.arcgis.com"];

// EPA retired the public EJScreen services; no replacement endpoint exists.
export const RETIRED = {
  ejscreen: "EPA retired the public EJScreen map services; no live replacement endpoint is available.",
};

const cache = ttlCache(6 * 60 * 60 * 1000);
const UA = { "User-Agent": "AccessMI-CHNA/1.0" };

async function fetchArcgis(url, fetchImpl) {
  const deadline = Date.now() + 9000;
  let lastErr = new Error("Upstream request failed");
  for (let attempt = 0; attempt < 2; attempt++) {
    const remaining = deadline - Date.now();
    if (remaining < 1500) break;
    try {
      const r = await fetchAllowed(url, { allowedHosts: ARCGIS_HOSTS, headers: UA, timeoutMs: remaining, fetchImpl });
      if (!r.ok) throw new Error(`Upstream HTTP ${r.status}`);
      const body = JSON.parse(r.text());
      // ArcGIS reports failures inside an HTTP 200 body.
      if (body && typeof body === "object" && "error" in body) {
        throw new Error(`Upstream ArcGIS error ${body.error?.code ?? ""}`.trim());
      }
      return body;
    } catch (err) {
      lastErr = err;
    }
  }
  throw lastErr;
}

export async function handle(req, deps = {}) {
  const env = deps.env ?? process.env;
  const g = guardGet(req, env);
  if (g.response) return g.response;
  const { cors } = g;
  const source = new URL(req.url).searchParams.get("source");

  if (source === "census-acs") {
    const censusKey = env.CENSUS_API_KEY;
    if (!censusKey) return json(500, { error: "CENSUS_API_KEY not set" }, cors);
    const censusUrl =
      `https://api.census.gov/data/${ACS5_YEAR}/acs/acs5` +
      `?get=NAME,B08201_001E,B08201_002E,B25044_001E,B25044_003E,B08303_001E,B08303_013E` +
      `&for=tract:*&in=state:${MI_STATE_FIPS}+county:${HFH_COUNTY_FIPS.join(",")}&key=${encodeURIComponent(censusKey)}`;
    try {
      const r = await fetchAllowed(censusUrl, { allowedHosts: CENSUS_HOSTS, timeoutMs: 9000, fetchImpl: deps.fetch });
      const text = r.text();
      if (!r.ok) throw new Error(`Census API ${r.status}`);
      if (isInvalidKeyBody(text)) {
        return json(502, { error: "CENSUS_API_KEY is invalid or expired", hint: INVALID_KEY_HINT }, cors);
      }
      const { rows, notes } = nullCensusSentinels(JSON.parse(text));
      return json(
        200,
        { data: rows, notes, acs_period: ACS5_PERIOD, fetched_at: new Date().toISOString() },
        { ...cors, ...cacheHeaders(3600) },
      );
    } catch {
      console.error("chna-data-proxy: census-acs upstream failed");
      return json(502, { error: "Census API request failed", source }, cors);
    }
  }

  if (source && Object.hasOwn(RETIRED, source)) {
    return json(503, { error: RETIRED[source], unavailable: true, source }, cors);
  }

  if (!source || !Object.hasOwn(SOURCES, source)) {
    return json(400, { error: "source must be one of: nri, pfas, cso, census-acs" }, cors);
  }

  const { url: targetUrl, label } = SOURCES[source];
  const fresh = cache.get(source);
  if (fresh) return new Response(fresh, { headers: { ...cors, "Content-Type": "application/json", "X-Cache": "hit", ...cacheHeaders(3600) } });

  try {
    const data = await fetchArcgis(targetUrl, deps.fetch);
    const body = JSON.stringify({ data, source: label, fetched_at: new Date().toISOString() });
    cache.set(source, body);
    return new Response(body, { headers: { ...cors, "Content-Type": "application/json", ...cacheHeaders(3600) } });
  } catch {
    // Serve stale cache rather than breaking the map on a transient outage.
    const stale = cache.stale(source);
    if (stale) return new Response(stale, { headers: { ...cors, "Content-Type": "application/json", "X-Cache": "stale" } });
    console.error(`chna-data-proxy: upstream failed for ${source}`);
    return json(502, { error: "Upstream request failed", source }, cors);
  }
}

export default (req) => handle(req);
