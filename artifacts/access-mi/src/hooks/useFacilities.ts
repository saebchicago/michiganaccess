import { useQuery } from "@tanstack/react-query";
import type { VerifiedFacilityType } from "@/data/verifiedHealthFacilities";
import { loadVerifiedFacilities, type CoordinateSource } from "@/lib/verifiedFacilityLookup";

/**
 * A verified health facility: a CMS-certified hospital or an active HRSA
 * health center site. Every field comes from those sources, except a
 * hospital's map position, which comes from the Census geocoder.
 *
 * This replaces the Supabase `facilities` table, a hand-seeded list that
 * carried unsourced attributes (telehealth, accepting new patients, system
 * affiliation, specialties, quality scores). Nothing here claims those.
 */
export interface Facility {
  id: string;
  name: string;
  facility_type: VerifiedFacilityType;
  subtype: string | null;
  address: string | null;
  city: string | null;
  county: string;
  state: "MI";
  zip: string | null;
  phone: string | null;
  has_emergency: boolean;
  ownership: string | null;
  operator_org: string | null;
  latitude: number | null;
  longitude: number | null;
  coordinate_source: CoordinateSource | null;
  source_url: string;
}

export type LocatedFacility = Facility & { latitude: number; longitude: number };

export function hasPosition(f: Facility): f is LocatedFacility {
  return Number.isFinite(f.latitude) && Number.isFinite(f.longitude);
}

const norm = (s: string) => s.trim().toLowerCase();

export async function loadFacilities(
  facilityTypes?: string[],
  county?: string | string[] | null,
): Promise<Facility[]> {
  const list = await loadVerifiedFacilities();
  const counties = county == null ? null : new Set((Array.isArray(county) ? county : [county]).map(norm));
  return list
    .filter((f) => !facilityTypes?.length || facilityTypes.includes(f.type))
    .filter((f) => !counties || counties.has(norm(f.county)))
    .map((f) => ({
      id: f.id,
      name: f.name,
      facility_type: f.type,
      subtype: f.subtype,
      address: f.address,
      city: f.city,
      county: f.county,
      state: "MI" as const,
      zip: f.zip,
      phone: f.phone,
      has_emergency: f.has_emergency,
      ownership: f.ownership,
      operator_org: f.operator_org ?? null,
      latitude: f.lat,
      longitude: f.lng,
      coordinate_source: f.coordinate_source,
      source_url: f.source_url,
    }));
}

export function useFacilities(facilityTypes?: string[], county?: string | string[] | null) {
  return useQuery({
    queryKey: ["verified-facilities", facilityTypes, county],
    queryFn: () => loadFacilities(facilityTypes, county),
    staleTime: Infinity,
  });
}
