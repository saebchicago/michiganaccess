// netlify/functions/cdc-proxy.mjs
//
// Ported from .migration-backup/supabase/functions/cdc-proxy. Same dataset
// catalog, Michigan-only SODA filter, measure sanitizing, limit clamp and
// response shape ({ results, count, source, cached_at }).
//
// Changes from the original: CORS limited to accessmi.org, the data.cdc.gov
// host is allowlisted (redirects re-checked), responses are size-capped and
// time out, and exception text is no longer returned to the browser.

import { json } from "./_shared/http.mjs";
import { cacheHeaders, fetchAllowed, guardGet } from "./_shared/upstream.mjs";

export const CDC_ENDPOINTS = {
  // CDC PLACES: Local Data for Better Health (county-level)
  "places-county": "https://data.cdc.gov/resource/swc5-untb.json",
  // CDC Chronic Disease Indicators
  "chronic-indicators": "https://data.cdc.gov/resource/g4ie-h725.json",
  // CDC COVID Community Levels (historical)
  "covid-levels": "https://data.cdc.gov/resource/3nnm-4jni.json",
  // CDC Environmental Health
  "env-health": "https://data.cdc.gov/resource/cwsq-ngmh.json",
};

export function buildCdcUrl(dataset, measure, limitParam) {
  const endpoint = Object.hasOwn(CDC_ENDPOINTS, dataset) ? CDC_ENDPOINTS[dataset] : null;
  if (!endpoint) return null;
  const limitRaw = Number(limitParam || "50");
  const limit = Math.min(Number.isFinite(limitRaw) ? Math.max(1, Math.floor(limitRaw)) : 50, 200);
  // Allow only alphanumeric, spaces, hyphens, underscores
  const safeMeasure = String(measure || "").replace(/[^a-zA-Z0-9_\s-]/g, "").slice(0, 100);
  // State is hardcoded to Michigan only
  const baseWhere = "stateabbr='MI'";
  const params = new URLSearchParams({ $limit: String(limit), $where: baseWhere });
  if (safeMeasure) params.set("$where", `${baseWhere} AND measure='${safeMeasure}'`);
  return `${endpoint}?${params.toString()}`;
}

export async function handle(req, deps = {}) {
  const g = guardGet(req, deps.env);
  if (g.response) return g.response;
  const { cors } = g;

  const sp = new URL(req.url).searchParams;
  const dataset = sp.get("dataset") || "places-county";
  const apiUrl = buildCdcUrl(dataset, sp.get("measure"), sp.get("limit"));
  if (!apiUrl) {
    return json(
      400,
      { error: `Unknown dataset. Available: ${Object.keys(CDC_ENDPOINTS).join(", ")}` },
      cors,
    );
  }

  const unavailable = (status) =>
    json(
      502,
      {
        error: "CDC API temporarily unavailable",
        status,
        fallback: true,
        message: "Data loading... Please try again shortly.",
      },
      cors,
    );

  try {
    const r = await fetchAllowed(apiUrl, {
      allowedHosts: ["data.cdc.gov"],
      headers: { Accept: "application/json" },
      fetchImpl: deps.fetch,
    });
    if (!r.ok) {
      console.error(`cdc-proxy: upstream ${r.status} for ${dataset}`);
      return unavailable(r.status);
    }
    const data = JSON.parse(r.text());
    return json(
      200,
      {
        results: data || [],
        count: Array.isArray(data) ? data.length : 0,
        source: "CDC Open Data (SODA API)",
        cached_at: new Date().toISOString(),
      },
      { ...cors, ...cacheHeaders(3600) },
    );
  } catch {
    console.error(`cdc-proxy: upstream failed for ${dataset}`);
    return unavailable(0);
  }
}

export default (req) => handle(req);
