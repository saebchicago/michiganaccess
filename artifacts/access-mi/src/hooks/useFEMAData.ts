// FEMA Disaster Declarations & National Risk Index
// Public REST API - no key required
// Docs: www.fema.gov/api/open

import { useQuery } from "@tanstack/react-query";

export interface FEMADisasterDeclaration {
  disasterNumber: number;
  declarationDate: string;
  disasterType: string;
  incidentType: string;
  title: string;
  state: string;
  county: string;
  programsActivated: string[];
  closeoutDate?: string;
  source: string;
}

export const FEMA_LIMIT = 50;

export async function fetchFEMADeclarations(
  county: string
): Promise<FEMADisasterDeclaration[]> {
  // Failures throw: an empty list must only ever mean FEMA answered with none.
  // State is the postal code and designatedArea reads "Wayne (County)",
  // as noted in lib/fema-client.ts.
  const countyParam = encodeURIComponent(`${county} (County)`);
  const url = `https://www.fema.gov/api/open/v2/` +
    `DisasterDeclarationsSummaries` +
    `?$filter=state eq 'MI' and ` +
    `designatedArea eq '${countyParam}'` +
    `&$orderby=declarationDate desc&$top=${FEMA_LIMIT}`;
  const res = await fetch(url, { signal: AbortSignal.timeout(10_000) });
  if (!res.ok) throw new Error(`FEMA request failed: ${res.status}`);
  const data = await res.json();
  if (!Array.isArray(data?.DisasterDeclarationsSummaries)) {
    throw new Error("FEMA response had no declaration list");
  }
  return data.DisasterDeclarationsSummaries
    .map((d: Record<string, unknown>) => ({
      disasterNumber: d.disasterNumber as number,
      declarationDate: d.declarationDate as string,
      disasterType: d.disasterType as string,
      incidentType: d.incidentType as string,
      title: (d.declarationTitle as string) || "",
      state: "MI",
      county,
      programsActivated: [
        // OpenFEMA's ih and ia flags are both Individual Assistance.
        ...(d.ihProgramDeclared || d.iaProgramDeclared
          ? ["Individual Assistance"]
          : []),
        ...(d.paProgramDeclared ? ["Public Assistance"] : []),
        ...(d.hmProgramDeclared ? ["Hazard Mitigation"] : []),
      ],
      closeoutDate: d.closeoutDate as string | undefined,
      source: "FEMA Disaster Declarations API",
    }));
}

export function useFEMADeclarations(county: string | null) {
  return useQuery({
    queryKey: ["fema-declarations", county],
    queryFn: () => county
      ? fetchFEMADeclarations(county)
      : Promise.resolve([]),
    enabled: !!county,
    staleTime: 1000 * 60 * 60 * 24,
    retry: 1,
  });
}
