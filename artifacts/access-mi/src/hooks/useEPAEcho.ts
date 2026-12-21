// EPA ECHO - Enforcement and Compliance History Online
// Served from a monthly county snapshot (src/data/epa-echo-county.generated.json,
// written by scripts/refresh-epa-echo.mjs and .github/workflows/epa-echo-refresh.yml).
// ECHO throttles shared cloud IPs, so calling it on every page view failed.
// A daily rolling job refreshes the stalest counties; each county carries
// its own fetch date, shown on the page.
// Docs: echo.epa.gov/tools/web-services

import { useQuery } from "@tanstack/react-query";

export interface ECHOFacility {
  id: string;
  name: string;
  address: string;
  city: string;
  programs: string[];
  /** Quarters in noncompliance out of the last 12 (3 years). null = not reported. */
  qtrsNoncompliance3yr: number | null;
  /** Formal enforcement actions in the last 5 years. null = not reported. */
  formalActions5yr: number | null;
  triReporter: boolean;
}

/**
 * County-wide counts from ECHO's own summary, so they are never capped at the
 * number of facility rows sampled. null = ECHO did not report that count.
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
  /** Facilities with 1+ quarters in noncompliance, drawn from `rowsSampled` rows. */
  facilities: ECHOFacility[];
  /** How many facility rows the list was drawn from (first page ECHO returns). */
  rowsSampled: number;
  /** ISO timestamp when this county was fetched from ECHO. */
  asOf: string;
}

interface Snapshot {
  provenance: { ingested_at?: string; populated?: boolean };
  counties: Record<string, Omit<ECHOCountyResult, "facilities" | "asOf"> & {
    noncompliant: ECHOFacility[];
    fetchedAt?: string;
  }>;
}

/**
 * Read one county from a snapshot. Throws when the snapshot is not populated
 * or the county is missing: zeros would read as a verified finding about the
 * county rather than as missing data. Exported for tests.
 */
export function readCountyFromSnapshot(
  snap: Snapshot,
  county: string,
): ECHOCountyResult {
  if (!snap?.provenance?.populated) {
    throw new Error("EPA ECHO data is unavailable.");
  }
  // Counties the rolling refresh has not reached yet are absent, not zero.
  const rec = snap.counties?.[county];
  if (!rec || typeof rec.summary?.total !== "number" || !rec.fetchedAt) {
    throw new Error("EPA ECHO data is unavailable.");
  }
  return {
    summary: rec.summary,
    facilities: rec.noncompliant ?? [],
    rowsSampled: rec.rowsSampled ?? 0,
    asOf: rec.fetchedAt,
  };
}

export async function fetchECHOFacilities(
  county: string,
): Promise<ECHOCountyResult> {
  // Code-split: the snapshot loads only on pages that show ECHO data.
  const mod = await import("@/data/epa-echo-county.generated.json");
  return readCountyFromSnapshot(mod.default as unknown as Snapshot, county);
}

export function useECHOFacilities(county: string | null) {
  return useQuery({
    queryKey: ["echo-snapshot", county],
    queryFn: () => fetchECHOFacilities(county as string),
    enabled: !!county,
    staleTime: Infinity,
    retry: false,
  });
}
