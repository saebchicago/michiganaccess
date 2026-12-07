// netlify/functions/gtfs-rt-proxy.mjs
//
// Ported from .migration-backup/supabase/functions/gtfs-rt-proxy. Same feed
// catalog, the same minimal GTFS-Realtime protobuf decoder (FeedMessage ->
// entity -> vehicle -> position), the OneBusAway JSON fallback for DDOT and
// the same response shape ({ feed, agency, vehicles, count, fetched_at,
// source_url, warning? }).
//
// Changes from the original: CORS limited to accessmi.org; feed hosts are
// allowlisted (redirects re-checked); responses are size-capped and time
// out; the decoder bounds-checks lengths; exception text is not returned.

import { json } from "./_shared/http.mjs";
import { UpstreamError, fetchAllowed, guardGet } from "./_shared/upstream.mjs";

export const FEEDS = {
  ddot: {
    urls: [
      "https://ddot.info/gtfsrt/vehiclePositions",
      "https://ddot.info/gtfsrt/vehiclepositions",
      "https://api.ddot.info/api/api/where/vehicles-for-agency/DDOT.json?key=BETA",
    ],
    agency: "DDOT (Detroit)",
    color: "#E85D4A",
  },
  theride: {
    urls: ["https://rt.theride.org/InfoPoint/GTFS-Realtime.ashx?Type=VehiclePosition"],
    agency: "TheRide (Ann Arbor)",
    color: "#00A3A1",
  },
};

const ALLOWED_HOSTS = ["ddot.info", "rt.theride.org"];

function decodeVarint(buf, offset) {
  let result = 0;
  let shift = 0;
  let pos = offset;
  while (pos < buf.length) {
    const byte = buf[pos];
    // Multiply rather than shift so values above 2^31 stay positive.
    result += (byte & 0x7f) * 2 ** shift;
    pos++;
    if ((byte & 0x80) === 0) break;
    shift += 7;
    if (shift > 63) break;
  }
  return [result, pos];
}

function decodeFloat(buf, offset) {
  if (offset + 4 > buf.length) return 0;
  return new DataView(buf.buffer, buf.byteOffset + offset, 4).getFloat32(0, true);
}

function decodeString(buf) {
  return new TextDecoder().decode(buf);
}

export function parseMessage(buf) {
  const fields = [];
  let pos = 0;
  while (pos < buf.length) {
    const [tag, afterTag] = decodeVarint(buf, pos);
    pos = afterTag;
    const fieldNumber = Math.floor(tag / 8);
    const wireType = tag & 0x7;
    if (wireType === 0) {
      const [val, np] = decodeVarint(buf, pos);
      fields.push({ fieldNumber, wireType, data: val });
      pos = np;
    } else if (wireType === 1) {
      if (pos + 8 > buf.length) break;
      fields.push({ fieldNumber, wireType, data: buf.subarray(pos, pos + 8) });
      pos += 8;
    } else if (wireType === 2) {
      const [len, np] = decodeVarint(buf, pos);
      pos = np;
      if (pos + len > buf.length) break;
      fields.push({ fieldNumber, wireType, data: buf.subarray(pos, pos + len) });
      pos += len;
    } else if (wireType === 5) {
      if (pos + 4 > buf.length) break;
      fields.push({ fieldNumber, wireType, data: buf.subarray(pos, pos + 4) });
      pos += 4;
    } else {
      break; // Unknown wire type
    }
  }
  return fields;
}

export function extractVehicles(feedBuf, agency, color) {
  const vehicles = [];
  try {
    for (const field of parseMessage(feedBuf)) {
      if (field.fieldNumber !== 2 || field.wireType !== 2) continue; // entity
      let entityId = "";
      let vehicleMsg = null;
      for (const ef of parseMessage(field.data)) {
        if (ef.fieldNumber === 1 && ef.wireType === 2) entityId = decodeString(ef.data);
        if (ef.fieldNumber === 4 && ef.wireType === 2) vehicleMsg = ef.data; // vehicle position
      }
      if (!vehicleMsg) continue;
      let lat = 0;
      let lon = 0;
      let bearing;
      let speed;
      let routeId = "";
      let tripId = "";
      let label = "";
      let timestamp = 0;
      for (const vf of parseMessage(vehicleMsg)) {
        if (vf.fieldNumber === 2 && vf.wireType === 2) {
          for (const pf of parseMessage(vf.data)) {
            if (pf.wireType !== 5) continue;
            if (pf.fieldNumber === 1) lat = decodeFloat(pf.data, 0);
            if (pf.fieldNumber === 2) lon = decodeFloat(pf.data, 0);
            if (pf.fieldNumber === 3) bearing = decodeFloat(pf.data, 0);
            if (pf.fieldNumber === 4) speed = decodeFloat(pf.data, 0);
          }
        }
        if (vf.fieldNumber === 1 && vf.wireType === 2) {
          for (const tf of parseMessage(vf.data)) {
            if (tf.fieldNumber === 1 && tf.wireType === 2) tripId = decodeString(tf.data);
            if (tf.fieldNumber === 5 && tf.wireType === 2) routeId = decodeString(tf.data);
          }
        }
        if (vf.fieldNumber === 8 && vf.wireType === 2) {
          for (const vdf of parseMessage(vf.data)) {
            if (vdf.fieldNumber === 2 && vdf.wireType === 2) label = decodeString(vdf.data);
          }
        }
        if (vf.fieldNumber === 5 && vf.wireType === 0) timestamp = vf.data;
      }
      if (lat !== 0 && lon !== 0) {
        vehicles.push({
          id: entityId || `${agency}-${vehicles.length}`,
          latitude: lat,
          longitude: lon,
          bearing,
          speed,
          routeId,
          tripId,
          label,
          timestamp: timestamp || undefined,
          agency,
          color,
        });
      }
    }
  } catch {
    console.error("gtfs-rt-proxy: protobuf parse error");
  }
  return vehicles;
}

export function parseOneBusAwayJSON(data, agency, color) {
  const vehicles = [];
  for (const v of data?.data?.list || []) {
    if (v.location?.lat && v.location?.lon) {
      vehicles.push({
        id: v.vehicleId || `${agency}-${vehicles.length}`,
        latitude: v.location.lat,
        longitude: v.location.lon,
        bearing: v.heading ?? undefined,
        routeId: v.routeId ?? undefined,
        tripId: v.tripId ?? undefined,
        label: v.vehicleId ?? undefined,
        timestamp: v.lastUpdateTime ? Math.floor(v.lastUpdateTime / 1000) : undefined,
        agency,
        color,
      });
    }
  }
  return vehicles;
}

export async function handle(req, deps = {}) {
  const g = guardGet(req, deps.env);
  if (g.response) return g.response;
  const { cors } = g;

  const feedId = new URL(req.url).searchParams.get("feed");
  const feedConfig = feedId && Object.hasOwn(FEEDS, feedId) ? FEEDS[feedId] : null;
  if (!feedConfig) {
    return json(
      400,
      { error: feedId ? "Unknown feed" : "Missing 'feed' parameter", available_feeds: Object.keys(FEEDS) },
      cors,
    );
  }

  let vehicles = [];
  let feedUrl = "";
  let feedError = "";
  for (const tryUrl of feedConfig.urls) {
    feedUrl = tryUrl;
    try {
      const r = await fetchAllowed(tryUrl, {
        allowedHosts: ALLOWED_HOSTS,
        headers: { Accept: "application/x-protobuf, application/json, */*" },
        timeoutMs: 5000,
        fetchImpl: deps.fetch,
      });
      if (!r.ok) {
        feedError = `${tryUrl} returned ${r.status}`;
        continue;
      }
      if (r.contentType.includes("json")) {
        vehicles = parseOneBusAwayJSON(JSON.parse(r.text()), feedConfig.agency, feedConfig.color);
      } else {
        if (r.bytes.length < 4) {
          feedError = `${tryUrl} returned empty/tiny response`;
          continue;
        }
        vehicles = extractVehicles(r.bytes, feedConfig.agency, feedConfig.color);
      }
      if (vehicles.length > 0) break;
    } catch (err) {
      feedError = `${tryUrl}: ${err instanceof UpstreamError ? err.message : "unreadable response"}`;
    }
  }

  return json(
    200,
    {
      feed: feedId,
      agency: feedConfig.agency,
      vehicles,
      count: vehicles.length,
      fetched_at: new Date().toISOString(),
      source_url: feedUrl,
      ...(vehicles.length === 0 && feedError ? { warning: feedError } : {}),
    },
    { ...cors, "Cache-Control": "public, max-age=15" },
  );
}

export default (req) => handle(req);
