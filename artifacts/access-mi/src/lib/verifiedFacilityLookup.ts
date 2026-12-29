// Lookups over the verified facility list (CMS-certified hospitals and
// HRSA health center sites) for surfaces that used to read the Supabase
// `facilities` table. That table is a hand-seeded copy that is not kept in
// step with the verified list, so search, chat and the nearby finder read
// the bundled list directly. The list loads on demand so it stays out of
// the entry chunk.
import type { VerifiedHealthFacility } from "@/data/verifiedHealthFacilities";

/** Where a facility's map position comes from. */
export type CoordinateSource = "source" | "census_geocoder";

export type PositionedVerifiedFacility = VerifiedHealthFacility & {
  coordinate_source: CoordinateSource | null;
};

let cache: Promise<PositionedVerifiedFacility[]> | null = null;

/**
 * The verified list, with Census geocoder positions filled in where the
 * source publishes none (CMS hospitals). Geocoded positions are MODELED:
 * interpolated along address ranges. A facility the geocoder could not match
 * keeps null coordinates and still counts everywhere.
 */
export function loadVerifiedFacilities(): Promise<PositionedVerifiedFacility[]> {
  cache ??= Promise.all([
    import("@/data/verifiedHealthFacilities"),
    import("@/data/facilityCoordinates.generated.json"),
  ]).then(([m, c]) => withPositions(m.VERIFIED_HEALTH_FACILITIES, c.default.coordinates));
  return cache;
}

export function withPositions(
  list: VerifiedHealthFacility[],
  geocoded: Record<string, { lat: number; lng: number }>,
): PositionedVerifiedFacility[] {
  return list.map((f) => {
    if (typeof f.lat === "number" && typeof f.lng === "number") {
      return { ...f, coordinate_source: "source" };
    }
    const g = geocoded[f.id];
    return g
      ? { ...f, lat: g.lat, lng: g.lng, coordinate_source: "census_geocoder" }
      : { ...f, coordinate_source: null };
  });
}

const norm = (s: string | null | undefined) => (s ?? "").trim().toLowerCase();

/** Facilities in one county, hospitals first, then by name. */
export function facilitiesInCounty(
  list: VerifiedHealthFacility[],
  county: string,
  limit = 10,
): VerifiedHealthFacility[] {
  const target = norm(county);
  return list
    .filter((f) => norm(f.county) === target)
    .sort(
      (a, b) =>
        (a.type === b.type ? 0 : a.type === "hospital" ? -1 : 1) ||
        a.name.localeCompare(b.name),
    )
    .slice(0, limit);
}

/**
 * Case-insensitive match on name, city or county. When `comboCounty` is set
 * (a "term in County" query), facilities in that county also match.
 * Name matches rank ahead of place matches.
 */
export function searchVerifiedFacilities(
  list: VerifiedHealthFacility[],
  term: string,
  comboCounty?: string | null,
  limit = 5,
): VerifiedHealthFacility[] {
  const q = norm(term);
  if (!q) return [];
  const combo = norm(comboCounty);
  const byName: VerifiedHealthFacility[] = [];
  const byPlace: VerifiedHealthFacility[] = [];
  for (const f of list) {
    if (norm(f.name).includes(q)) byName.push(f);
    else if (
      norm(f.city).includes(q) ||
      norm(f.county).includes(q) ||
      (combo && norm(f.county) === combo)
    )
      byPlace.push(f);
  }
  return [...byName, ...byPlace].slice(0, limit);
}

export type LocatedVerifiedFacility = VerifiedHealthFacility & {
  lat: number;
  lng: number;
};

/** Only facilities the source publishes coordinates for. */
export function verifiedWithCoordinates(
  list: VerifiedHealthFacility[],
): LocatedVerifiedFacility[] {
  return list.filter(
    (f): f is LocatedVerifiedFacility =>
      typeof f.lat === "number" &&
      typeof f.lng === "number" &&
      Number.isFinite(f.lat) &&
      Number.isFinite(f.lng),
  );
}

/** Key for spotting the same site in two lists. */
export function facilityDedupeKey(name: string, city: string | null | undefined) {
  return `${norm(name).replace(/[^a-z0-9]+/g, " ").trim()}|${norm(city)}`;
}
