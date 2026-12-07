// netlify/functions/arcgis-proxy.mjs
//
// Ported from supabase/functions/arcgis-proxy. Same layer catalog, same
// transforms and the same response shape ({ data, cached, fetched_at }).
//
// Changes from the original:
//   - the free-form ?url= passthrough is removed. No client uses it (every
//     caller passes ?layer=), and it turned the function into a proxy for any
//     URL on the trusted hosts. Only catalog layers are served.
//   - redirects are re-validated against the host allowlist, responses are
//     size-capped and time out; CORS is limited to accessmi.org.
//   - upstream error text is not echoed to the browser.

import { json } from "./_shared/http.mjs";
import { UpstreamError, cacheHeaders, fetchAllowed, guardGet, ttlCache } from "./_shared/upstream.mjs";

export const ENDPOINTS = {
  "county-boundaries": {
    url: "https://services.arcgis.com/P3ePLMYs2RVChkJx/arcgis/rest/services/USA_Counties_Generalized_Boundaries/FeatureServer/0/query?where=STATE_NAME%3D%27Michigan%27&outFields=NAME,POPULATION,SQMI&f=geojson&outSR=4326&returnGeometry=true",
  },
  "mdot-workzones": {
    url: "https://mdotgis.state.mi.us/arcgis/rest/services/Widget/NextGenPrFinderPub/FeatureServer/275/query?where=1%3D1&outFields=*&f=geojson&outSR=4326&resultRecordCount=200",
  },
  "egle-air": {
    url: "https://utility.arcgis.com/usrsvcs/servers/7667046c1a724cebaf153ec1336f74f4/rest/services/EGLE/AirMonitoring/MapServer/0/query?where=1%3D1&outFields=SiteName,MonitorType,AqsId,StationAddress&f=json&outSR=4326",
    transform: "esriJson",
  },
  "ev-stations": {
    url: "https://developer.nlr.gov/api/alt-fuel-stations/v1.json?api_key=DEMO_KEY&fuel_type=ELEC&state=MI&limit=200",
    transform: "nrelAfdc",
  },
  "ddot-routes": {
    url: "https://services2.arcgis.com/qvkbeam7Wirps6zC/ArcGIS/rest/services/DDOT_Bus_Routes/FeatureServer/0/query?where=1%3D1&outFields=*&f=geojson&outSR=4326",
  },
  "cata-routes": {
    // Lansing CATA doesn't have a public ArcGIS FeatureServer; placeholder returns empty
    url: "https://services2.arcgis.com/qvkbeam7Wirps6zC/ArcGIS/rest/services/DDOT_Bus_Routes/FeatureServer/0/query?where=1%3D0&outFields=*&f=geojson&outSR=4326",
  },
  "pfas-sites": {
    url: "https://services1.arcgis.com/FNjlrOFR0aGJ71Tg/arcgis/rest/services/Michigan_PFAS_Sites_and_Areas_of_Interest_PUBLIC_view/FeatureServer/1/query?where=1%3D1&outFields=Name,County,City,Type,SiteOrAoi,ResidentialWellsSampled,WebpageSite&f=geojson&outSR=4326&resultRecordCount=1000",
  },
};

export const TRUSTED_HOSTS = [
  "services.arcgis.com",
  "services1.arcgis.com",
  "services2.arcgis.com",
  "utility.arcgis.com",
  "mdotgis.state.mi.us",
  "mdotjboss.state.mi.us",
  "gisagoegle.state.mi.us",
  "gis-michigan.opendata.arcgis.com",
  "gis.michigan.opendata.arcgis.com",
  "data.detroitmi.gov",
  "gis.ridecata.com",
  "developer.nrel.gov",
  "developer.nlr.gov",
  "api.nlr.gov",
];

export function esriJsonToGeoJSON(data) {
  const features = (data?.features || []).map((f) => ({
    type: "Feature",
    geometry: {
      type: "Point",
      coordinates: [f.geometry?.x ?? 0, f.geometry?.y ?? 0],
    },
    properties: f.attributes || {},
  }));
  return { type: "FeatureCollection", features };
}

export function nrelAfdcToGeoJSON(data) {
  const stations = data?.fuel_stations || [];
  const features = stations.map((s) => ({
    type: "Feature",
    geometry: { type: "Point", coordinates: [s.longitude, s.latitude] },
    properties: {
      Station_Name: s.station_name,
      Street_Address: s.street_address,
      City: s.city,
      ZIP: s.zip,
      EV_Level2_EVSE_Num: s.ev_level2_evse_num,
      EV_DC_Fast_Count: s.ev_dc_fast_num,
      EV_Network: s.ev_network,
      EV_Connector_Types: s.ev_connector_types?.join(", ") || "",
      Access: s.access_code,
      Status: s.status_code,
    },
  }));
  return { type: "FeatureCollection", features };
}

const cache = ttlCache(60 * 60 * 1000);

export async function handle(req, deps = {}) {
  const g = guardGet(req, deps.env);
  if (g.response) return g.response;
  const { cors } = g;

  const layer = new URL(req.url).searchParams.get("layer");
  const endpoint = layer && Object.hasOwn(ENDPOINTS, layer) ? ENDPOINTS[layer] : null;
  if (!endpoint) {
    return json(
      400,
      {
        error: layer ? "Unknown layer" : "Missing 'layer' parameter",
        available_layers: Object.keys(ENDPOINTS),
      },
      cors,
    );
  }

  const hit = cache.get(layer);
  if (hit) {
    return json(
      200,
      { data: hit.data, cached: true, cached_at: new Date(hit.ts).toISOString() },
      { ...cors, ...cacheHeaders(3600) },
    );
  }

  try {
    const r = await fetchAllowed(endpoint.url, {
      allowedHosts: TRUSTED_HOSTS,
      headers: { Accept: "application/json" },
      fetchImpl: deps.fetch,
    });
    if (!r.ok) {
      console.error(`arcgis-proxy: upstream ${r.status} for ${layer}`);
      // Surface the failure. Returning HTTP 200 with an empty FeatureCollection
      // made the UI render "no data" for what is actually an outage.
      return json(
        502,
        { error: `Upstream returned ${r.status}`, layer, fetched_at: new Date().toISOString() },
        cors,
      );
    }
    let data = JSON.parse(r.text());
    if (endpoint.transform === "esriJson") data = esriJsonToGeoJSON(data);
    else if (endpoint.transform === "nrelAfdc") data = nrelAfdcToGeoJSON(data);
    cache.set(layer, { data, ts: Date.now() });
    return json(
      200,
      { data, cached: false, fetched_at: new Date().toISOString() },
      { ...cors, ...cacheHeaders(3600) },
    );
  } catch (err) {
    console.error(`arcgis-proxy: ${err instanceof UpstreamError ? err.message : "upstream parse failed"} (${layer})`);
    return json(502, { error: "Failed to fetch data", layer, fetched_at: new Date().toISOString() }, cors);
  }
}

export default (req) => handle(req);
