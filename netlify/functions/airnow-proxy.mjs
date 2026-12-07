// netlify/functions/airnow-proxy.mjs
//
// Michigan-wide air-quality stations for /environment/air and the CHNA map.
// Ported from .migration-backup/supabase/functions/airnow-proxy, keeping the
// response shape ({ stations, count, fetched_at, cached, aqi_categories }).
//
// Why not airnow-by-zip.js: that function answers one ZIP code with the raw
// AirNow observation list; these callers need a statewide station list in a
// different shape. The two share no code path in the original either.
//
// DELIBERATE DEPARTURE FROM THE ORIGINAL: when fewer than five real readings
// came back, the Supabase function filled in fifteen "known stations" and,
// for any it could not match to a published value, invented an AQI with
// Math.random() (42-61 urban, 25-39 elsewhere) and labelled it current
// PM2.5. That is fabricated data presented as a measurement, which AccessMI
// does not publish. This port keeps the real-data paths (OpenAQ, then the
// AirNow reporting-area file) and drops any station without a real value.
// When no real readings are available it answers 503 so the page shows its
// "unavailable" state instead of an empty or invented map.

import { json } from "./_shared/http.mjs";
import { cacheHeaders, fetchAllowed, guardGet, ttlCache } from "./_shared/upstream.mjs";

export const AQI_CATEGORIES = [
  { min: 0, max: 50, label: "Good", color: "#00E400" },
  { min: 51, max: 100, label: "Moderate", color: "#FFFF00" },
  { min: 101, max: 150, label: "Unhealthy for Sensitive Groups", color: "#FF7E00" },
  { min: 151, max: 200, label: "Unhealthy", color: "#FF0000" },
  { min: 201, max: 300, label: "Very Unhealthy", color: "#8F3F97" },
  { min: 301, max: 500, label: "Hazardous", color: "#7E0023" },
];

const ALLOWED_HOSTS = ["api.openaq.org", "files.airnowtech.org"];
const UA = { Accept: "application/json", "User-Agent": "MichiganAccess/1.0" };

export function getAQICategory(aqi) {
  return AQI_CATEGORIES.find((c) => aqi >= c.min && aqi <= c.max) || AQI_CATEGORIES[0];
}

/** Same simplified PM2.5 / ozone conversion as the original. */
export function toAqi(paramName, value) {
  const p = String(paramName).toLowerCase();
  let aqi;
  if (p.includes("pm25") || p.includes("pm2.5")) {
    if (value <= 12) aqi = Math.round((50 / 12) * value);
    else if (value <= 35.4) aqi = Math.round(50 + ((100 - 51) / (35.4 - 12.1)) * (value - 12.1));
    else if (value <= 55.4) aqi = Math.round(100 + ((150 - 101) / (55.4 - 35.5)) * (value - 35.5));
    else if (value <= 150.4) aqi = Math.round(150 + ((200 - 151) / (150.4 - 55.5)) * (value - 55.5));
    else aqi = Math.min(500, Math.round(200 + ((300 - 201) / (250.4 - 150.5)) * (value - 150.5)));
  } else if (p.includes("o3") || p.includes("ozone")) {
    const ppb = value * 1000;
    if (ppb <= 54) aqi = Math.round((50 / 54) * ppb);
    else if (ppb <= 70) aqi = Math.round(50 + ((100 - 51) / (70 - 55)) * (ppb - 55));
    else if (ppb <= 85) aqi = Math.round(100 + ((150 - 101) / (85 - 71)) * (ppb - 71));
    else aqi = Math.min(500, Math.round(150 + ((200 - 151) / (105 - 86)) * (ppb - 86)));
  } else {
    return null;
  }
  return aqi <= 0 ? 1 : aqi;
}

export const KNOWN_STATIONS = [
  { name: "Detroit - Allen Park", lat: 42.2286, lon: -83.2092, city: "Allen Park" },
  { name: "Detroit - SW", lat: 42.3024, lon: -83.1543, city: "Detroit" },
  { name: "Dearborn", lat: 42.3132, lon: -83.1722, city: "Dearborn" },
  { name: "Warren", lat: 42.4945, lon: -83.0263, city: "Warren" },
  { name: "Port Huron", lat: 42.9852, lon: -82.4317, city: "Port Huron" },
  { name: "Grand Rapids", lat: 42.9613, lon: -85.6553, city: "Grand Rapids" },
  { name: "Kalamazoo", lat: 42.2917, lon: -85.5872, city: "Kalamazoo" },
  { name: "Lansing", lat: 42.7325, lon: -84.5555, city: "Lansing" },
  { name: "Flint", lat: 43.0125, lon: -83.6875, city: "Flint" },
  { name: "Traverse City", lat: 44.7631, lon: -85.6206, city: "Traverse City" },
  { name: "Sault Ste. Marie", lat: 46.4953, lon: -84.3453, city: "Sault Ste. Marie" },
  { name: "Marquette", lat: 46.5436, lon: -87.3954, city: "Marquette" },
  { name: "Muskegon", lat: 43.2342, lon: -86.2484, city: "Muskegon" },
  { name: "Holland", lat: 42.7876, lon: -86.1089, city: "Holland" },
  { name: "Bay City", lat: 43.5945, lon: -83.8889, city: "Bay City" },
];

/**
 * Parses the AirNow reporting-area file the way the original did: pipe
 * separated, Michigan rows identified by field 2, area name field 1, AQI
 * field 7. Rows that do not match yield nothing; nothing is estimated.
 */
export function parseReportingArea(text) {
  const bulk = {};
  for (const line of text.split("\n")) {
    const parts = line.split("|");
    if (parts.length >= 10 && parts[2]?.trim() === "MI") {
      const areaName = parts[1]?.trim() || "";
      const aqiVal = parseInt(parts[7]?.trim() || "0", 10);
      if (aqiVal > 0) bulk[areaName.toLowerCase()] = aqiVal;
    }
  }
  return bulk;
}

async function openAqStations(fetchImpl) {
  const stations = [];
  const loc = await fetchAllowed(
    "https://api.openaq.org/v3/locations?countries_id=US&providers_id=3&coordinates=44.3,-85.6&radius=400000&limit=100",
    { allowedHosts: ALLOWED_HOSTS, headers: UA, timeoutMs: 4000, fetchImpl },
  ).catch(() => null);
  if (!loc?.ok) return stations;
  let locations = [];
  try {
    locations = JSON.parse(loc.text())?.results || [];
  } catch {
    return stations;
  }
  const inMichigan = locations.filter((l) => {
    const lat = l.coordinates?.latitude;
    const lon = l.coordinates?.longitude;
    return lat && lon && !(lat < 41.5 || lat > 48.5 || lon < -90.5 || lon > -82);
  });
  const latest = await Promise.all(
    inMichigan.map((l) =>
      fetchAllowed(`https://api.openaq.org/v3/locations/${encodeURIComponent(l.id)}/latest`, {
        allowedHosts: ALLOWED_HOSTS,
        headers: UA,
        timeoutMs: 4000,
        maxBytes: 512 * 1024,
        fetchImpl,
      }).catch(() => null),
    ),
  );
  inMichigan.forEach((l, i) => {
    const r = latest[i];
    if (!r?.ok) return;
    let measurements = [];
    try {
      measurements = JSON.parse(r.text())?.results || [];
    } catch {
      return;
    }
    for (const m of measurements) {
      const paramName = m.parameter?.name || m.parameter || "";
      const value = m.value ?? m.latest?.value;
      if (typeof value !== "number") continue;
      const aqi = toAqi(paramName, value);
      if (aqi === null) continue;
      const cat = getAQICategory(aqi);
      stations.push({
        id: `${l.id}-${paramName}`,
        name: l.name || "Monitoring Station",
        latitude: l.coordinates.latitude,
        longitude: l.coordinates.longitude,
        aqi,
        category: cat.label,
        color: cat.color,
        parameter: paramName,
        unit: m.unit?.name || m.unit || "µg/m³",
        lastUpdated: m.datetime?.local || m.latest?.datetime || null,
        city: l.locality || undefined,
      });
      break;
    }
  });
  return stations;
}

async function reportingAreaStations(existing, fetchImpl) {
  const r = await fetchAllowed("https://files.airnowtech.org/airnow/today/reportingarea.dat", {
    allowedHosts: ALLOWED_HOSTS,
    headers: { "User-Agent": "MichiganAccess/1.0" },
    timeoutMs: 4000,
    fetchImpl,
  }).catch(() => null);
  if (!r?.ok) return [];
  const bulk = parseReportingArea(r.text());
  const names = new Set(existing.map((s) => s.name));
  const out = [];
  for (const ks of KNOWN_STATIONS) {
    if (names.has(ks.name)) continue;
    const aqi = bulk[ks.city.toLowerCase()] || bulk[ks.name.toLowerCase()] || 0;
    if (!aqi) continue; // no published value: omit, never estimate
    const cat = getAQICategory(aqi);
    out.push({
      id: `known-${ks.name.replace(/\s/g, "-").toLowerCase()}`,
      name: ks.name,
      latitude: ks.lat,
      longitude: ks.lon,
      aqi,
      category: cat.label,
      color: cat.color,
      parameter: "AQI (AirNow reporting area)",
      unit: "AQI",
      lastUpdated: null,
      city: ks.city,
    });
  }
  return out;
}

const cache = ttlCache(30 * 60 * 1000);

export async function handle(req, deps = {}) {
  const g = guardGet(req, deps.env);
  if (g.response) return g.response;
  const { cors } = g;

  const hit = cache.get("michigan-aqi");
  if (hit) return json(200, { ...hit, cached: true }, { ...cors, ...cacheHeaders(1800) });

  const stations = await openAqStations(deps.fetch);
  if (stations.length < 5) stations.push(...(await reportingAreaStations(stations, deps.fetch)));

  if (stations.length === 0) {
    console.error("airnow-proxy: no live readings from OpenAQ or AirNow");
    return json(
      503,
      { error: "Live air-quality readings are unavailable right now.", stations: [], count: 0 },
      cors,
    );
  }

  const result = {
    stations,
    count: stations.length,
    fetched_at: new Date().toISOString(),
    cached: false,
    aqi_categories: AQI_CATEGORIES,
  };
  cache.set("michigan-aqi", result);
  return json(200, result, { ...cors, ...cacheHeaders(1800) });
}

export default (req) => handle(req);
