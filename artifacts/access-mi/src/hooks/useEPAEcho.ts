// EPA ECHO - Enforcement and Compliance History Online
// Routed through a Netlify Function proxy because echodata.epa.gov does not
// set a permissive Access-Control-Allow-Origin header and direct browser
// fetches are CORS-blocked. The upstream API itself remains public, no key.
// Docs: echo.epa.gov/tools/web-services

import { useQuery } from "@tanstack/react-query";

export interface ECHOFacility {
  id: string;
  name: string;
  address: string;
  city: string;
  county: string;
  lat: number | null;
  lon: number | null;
  programs: string[];
  /** Quarters in noncompliance out of the last 12 (3 years). null = not reported. */
  qtrsNoncompliance3yr: number | null;
  /** Formal enforcement actions in the last 5 years. null = not reported. */
  formalActions5yr: number | null;
  /** Inspections or evaluations in the last 5 years. null = not reported. */
  inspections5yr: number | null;
  triReporter: boolean;
  naicsCodes: string;
  source: string;
}

/**
 * County-wide counts from ECHO's own summary, so they are never capped at the
 * number of facility rows returned. null = ECHO did not report that count.
 */
export interface ECHOSummary {
  total: number;
  caa: number | null;
  cwa: number | null;
  rcra: number | null;
  tri: number | null;
  noncompliance3yr: number | null;
  formalAction5yr: number | null;
}

export interface ECHOCountyResult {
  summary: ECHOSummary;
  /** First page of facility rows (up to 100), not the full county list. */
  facilities: ECHOFacility[];
}

function toCount(v: unknown): number | null {
  if (v === null || v === undefined || v === "") return null;
  const n = Number.parseInt(String(v), 10);
  return Number.isFinite(n) ? n : null;
}

function toCoord(v: unknown): number | null {
  const n = Number.parseFloat(String(v ?? ""));
  return Number.isFinite(n) && n !== 0 ? n : null;
}

/** Map one ECHO All Media facility row. Exported for tests. */
export function mapECHOFacility(
  f: Record<string, unknown>,
  county: string,
): ECHOFacility {
  const flag = (k: string) => f[k] === "Y";
  return {
    id: String(f.RegistryID ?? ""),
    name: String(f.FacName ?? ""),
    address: String(f.FacStreet ?? ""),
    city: String(f.FacCity ?? ""),
    county,
    lat: toCoord(f.FacLat),
    lon: toCoord(f.FacLong),
    programs: [
      ...(flag("AIRFlag") ? ["CAA"] : []),
      ...(flag("NPDESFlag") ? ["CWA"] : []),
      ...(flag("RCRAFlag") ? ["RCRA"] : []),
      ...(flag("SDWISFlag") ? ["SDWA"] : []),
    ],
    qtrsNoncompliance3yr: toCount(f.FacQtrsWithNC),
    formalActions5yr: toCount(f.FacFormalActionCount),
    inspections5yr: toCount(f.FacInspectionCount),
    triReporter: flag("TRIFlag"),
    naicsCodes: String(f.FacNAICSCodes ?? ""),
    source: "EPA ECHO Enforcement and Compliance History Online",
  };
}

/**
 * Throws on any transport or upstream failure, and on a response without a
 * county total. It must never return an empty result for a failed request:
 * zeros would read as a verified finding about the county rather than as
 * missing data. Callers surface `isError` as an explicit unavailable state.
 */
export async function fetchECHOFacilities(
  county: string,
  state: string = "MI",
): Promise<ECHOCountyResult> {
  const url =
    `/.netlify/functions/epa-echo-facilities` +
    `?state=${encodeURIComponent(state)}` +
    `&county=${encodeURIComponent(county)}`;
  const res = await fetch(url);
  if (!res.ok) {
    throw new Error("EPA ECHO data is unavailable.");
  }
  const contentType = res.headers.get("content-type") ?? "";
  if (!contentType.includes("json")) {
    // A 200 carrying HTML means the proxy returned an error page.
    throw new Error("EPA ECHO data is unavailable.");
  }
  const data = await res.json();
  const s = data?.summary;
  const total = toCount(s?.total);
  if (total === null || !Array.isArray(data?.facilities)) {
    throw new Error("EPA ECHO data is unavailable.");
  }
  return {
    summary: {
      total,
      caa: toCount(s.caa),
      cwa: toCount(s.cwa),
      rcra: toCount(s.rcra),
      tri: toCount(s.tri),
      noncompliance3yr: toCount(s.noncompliance3yr),
      formalAction5yr: toCount(s.formalAction5yr),
    },
    facilities: data.facilities.map((f: Record<string, unknown>) =>
      mapECHOFacility(f, county),
    ),
  };
}

export function useECHOFacilities(county: string | null) {
  return useQuery({
    queryKey: ["echo-facilities-v2", county],
    queryFn: () => fetchECHOFacilities(county as string),
    enabled: !!county,
    staleTime: 1000 * 60 * 60 * 12,
    retry: 1,
  });
}

