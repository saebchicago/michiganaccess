// netlify/functions/npi-proxy.mjs
//
// Ported from .migration-backup/supabase/functions/npi-proxy: forwards a
// provider search to the CMS NPPES NPI Registry API (v2.1) and returns its
// JSON body and status unchanged.
//
// Changes from the original: the original forwarded every query parameter
// verbatim. This version forwards only documented NPPES search parameters,
// each length-capped, so the function cannot be pointed at anything else.
// CORS is limited to accessmi.org; the host is allowlisted (redirects
// re-checked); responses are size-capped and time out.

import { json } from "./_shared/http.mjs";
import { cacheHeaders, fetchAllowed, guardGet } from "./_shared/upstream.mjs";

const NPI_BASE = "https://npiregistry.cms.hhs.gov/api/?version=2.1";

/** Search parameters the NPPES API documents (version is fixed above). */
export const NPI_PARAMS = new Set([
  "number",
  "enumeration_type",
  "taxonomy_description",
  "name_purpose",
  "first_name",
  "use_first_name_alias",
  "last_name",
  "organization_name",
  "address_purpose",
  "city",
  "state",
  "postal_code",
  "country_code",
  "limit",
  "skip",
  "pretty",
]);

export function buildNpiUrl(search) {
  const out = new URLSearchParams();
  for (const [k, v] of new URLSearchParams(search)) {
    if (!NPI_PARAMS.has(k)) continue;
    out.append(k, String(v).slice(0, 100));
  }
  const qs = out.toString();
  return qs ? `${NPI_BASE}&${qs}` : NPI_BASE;
}

export async function handle(req, deps = {}) {
  const g = guardGet(req, deps.env);
  if (g.response) return g.response;
  const { cors } = g;

  try {
    const r = await fetchAllowed(buildNpiUrl(new URL(req.url).search), {
      allowedHosts: ["npiregistry.cms.hhs.gov"],
      headers: { Accept: "application/json" },
      maxBytes: 2 * 1024 * 1024,
      fetchImpl: deps.fetch,
    });
    return new Response(r.bytes, {
      status: r.status,
      headers: {
        ...cors,
        "Content-Type": "application/json",
        ...(r.ok ? cacheHeaders(300) : { "Cache-Control": "no-store" }),
      },
    });
  } catch {
    console.error("npi-proxy: upstream failed");
    return json(500, { error: "Failed to fetch from NPI registry" }, cors);
  }
}

export default (req) => handle(req);
