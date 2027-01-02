const CT_BASE = "https://clinicaltrials.gov/api/v2";

export interface ClinicalTrial {
  nctId: string;
  title: string;
  status: string;
  conditions: string[];
  phase: string;
  locations: string[];
  startDate: string;
  sponsor: string;
  url: string;
}

export interface TrialSearch {
  trials: ClinicalTrial[];
  /** Every study matching the search, not the page returned. */
  total?: number;
}

// Failures throw: an empty list must only ever mean no study matched.
export async function searchMichiganTrials(condition?: string): Promise<TrialSearch> {
  const params = new URLSearchParams({
    "query.locn": "Michigan",
    "filter.overallStatus": "RECRUITING",
    pageSize: "15",
    format: "json",
    countTotal: "true",
  });
  if (condition) params.set("query.cond", condition);

  const res = await fetch(`${CT_BASE}/studies?${params}`, {
    signal: AbortSignal.timeout(10_000),
  });
  if (!res.ok) throw new Error(`ClinicalTrials.gov request failed: ${res.status}`);
  const data = await res.json();
  if (!Array.isArray(data?.studies)) {
    throw new Error("ClinicalTrials.gov answer had no study list");
  }
  const trials = data.studies.map((s: any) => {
    const p = s.protocolSection;
    return {
      nctId: p?.identificationModule?.nctId || "",
      title: p?.identificationModule?.briefTitle || "",
      status: p?.statusModule?.overallStatus || "",
      conditions: p?.conditionsModule?.conditions || [],
      phase: (p?.designModule?.phases || [])[0] || "N/A",
      locations: (p?.contactsLocationsModule?.locations || [])
        .filter((l: any) => l.state === "Michigan")
        .slice(0, 3)
        .map((l: any) => `${l.facility || ""}, ${l.city || ""}`),
      startDate: p?.statusModule?.startDateStruct?.date || "",
      sponsor: p?.sponsorCollaboratorsModule?.leadSponsor?.name || "",
      url: `https://clinicaltrials.gov/study/${p?.identificationModule?.nctId}`,
    };
  });
  return { trials, total: data.totalCount };
}
