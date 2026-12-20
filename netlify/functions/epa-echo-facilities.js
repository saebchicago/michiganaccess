// netlify/functions/epa-echo-facilities.js
// CORS proxy for EPA ECHO (Enforcement and Compliance History Online),
// All Media Programs facility search. Public REST API, no key required, but
// it does not allow cross-origin browser fetches.
//
// Two upstream calls per county, per the ECHO "All Data" service design:
//   1. echo_rest_services.get_facilities  -> county-wide summary counts + QueryID
//   2. echo_rest_services.get_qid         -> the first page of facility rows
// The county-wide counts come from step 1, so totals are never capped at the
// page size. The earlier dfr_rest_services.get_facilities call returned HTTP
// 500 for every query (verified 2026-12-20) and is not used.
//
// ECHO throttles above 300 requests/hour or 1,500/day. Successful responses
// are cached at Netlify's CDN for 12 hours (durable), so each county costs at
// most two upstream calls per 12 hours. Error responses are never cached.
//
// Docs: https://echo.epa.gov/tools/web-services (All Media Programs).

const ALLOWED_ORIGINS = new Set([
  "https://accessmi.org",
  "https://www.accessmi.org",
  "http://localhost:5173",
  "http://localhost:4173",
  "http://localhost:8080",
  "http://localhost:8088",
]);

const BASE = "https://echodata.epa.gov/echo/echo_rest_services";
const PAGE_SIZE = 100;
const UPSTREAM_TIMEOUT_MS = 8000;

function corsHeaders(event) {
  const origin = (event.headers || {}).origin || "";
  return {
    "Content-Type": "application/json",
    "Access-Control-Allow-Origin": ALLOWED_ORIGINS.has(origin)
      ? origin
      : "https://accessmi.org",
    "Access-Control-Allow-Headers": "Content-Type",
    "Access-Control-Allow-Methods": "GET, OPTIONS",
    Vary: "Origin",
  };
}

function ok(event, body) {
  return {
    statusCode: 200,
    headers: {
      ...corsHeaders(event),
      "Cache-Control": "public, max-age=3600",
      "Netlify-CDN-Cache-Control":
        "public, s-maxage=43200, stale-while-revalidate=86400, durable",
    },
    body: JSON.stringify(body),
  };
}

function fail(event, statusCode, error) {
  return {
    statusCode,
    headers: { ...corsHeaders(event), "Cache-Control": "no-store" },
    body: JSON.stringify({ error }),
  };
}

async function getJson(url) {
  const res = await fetch(url, {
    headers: { Accept: "application/json" },
    signal: AbortSignal.timeout(UPSTREAM_TIMEOUT_MS),
  });
  if (!res.ok) {
    const err = new Error(`upstream ${res.status}`);
    err.status = res.status;
    throw err;
  }
  const data = await res.json();
  if (data?.Results?.Error) {
    const err = new Error(
      `upstream error: ${data.Results.Error.ErrorMessage || "unknown"}`,
    );
    err.status = 502;
    throw err;
  }
  return data;
}

function toCount(v) {
  const n = Number.parseInt(v, 10);
  return Number.isFinite(n) ? n : null;
}

export async function handler(event) {
  if (event.httpMethod === "OPTIONS") {
    return { statusCode: 204, headers: corsHeaders(event), body: "" };
  }
  if (event.httpMethod !== "GET") {
    return fail(event, 405, "Method not allowed");
  }

  const params = event.queryStringParameters || {};
  const state = (params.state || "MI").toUpperCase();
  const county = params.county || "";

  if (!/^[A-Z]{2}$/.test(state)) {
    return fail(event, 400, "state must be a 2-letter US state code");
  }
  if (!county || !/^[A-Za-z .'-]{1,60}$/.test(county)) {
    return fail(event, 400, "county must be a county name");
  }

  try {
    const search =
      `${BASE}.get_facilities?output=JSON&p_st=${state}` +
      `&p_co=${encodeURIComponent(county)}&p_act=Y&responseset=${PAGE_SIZE}`;
    const summary = (await getJson(search)).Results || {};
    const qid = summary.QueryID;
    const total = toCount(summary.QueryRows);
    if (total === null) {
      throw Object.assign(new Error("no QueryRows in summary"), { status: 502 });
    }

    let facilities = [];
    if (total > 0) {
      if (!qid) {
        throw Object.assign(new Error("no QueryID in summary"), { status: 502 });
      }
      const page = await getJson(
        `${BASE}.get_qid?output=JSON&qid=${encodeURIComponent(qid)}&pageno=1`,
      );
      facilities = page?.Results?.Facilities;
      if (!Array.isArray(facilities)) {
        throw Object.assign(new Error("no Facilities array"), { status: 502 });
      }
    }

    return ok(event, {
      source: "EPA ECHO All Media Programs facility search",
      county,
      state,
      activeOnly: true,
      summary: {
        total,
        caa: toCount(summary.CAARows),
        cwa: toCount(summary.CWARows),
        rcra: toCount(summary.RCRRows),
        tri: toCount(summary.TRIRows),
        // Facilities with 1+ quarters in noncompliance in the last 3 years.
        noncompliance3yr: toCount(summary.V3Rows),
        // Facilities with a formal enforcement action in the last 5 years.
        formalAction5yr: toCount(summary.FEARows),
      },
      facilities,
    });
  } catch (err) {
    const status = err && err.status === 429 ? 429 : 502;
    console.error("epa-echo-facilities:", err && err.message);
    return fail(
      event,
      status,
      status === 429 ? "Rate limit exceeded" : "EPA ECHO upstream error",
    );
  }
}
