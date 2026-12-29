import { describe, expect, it } from "vitest";
import { hasPosition, loadFacilities } from "../useFacilities";
import { withPositions } from "@/lib/verifiedFacilityLookup";
import {
  VERIFIED_FACILITY_PROVENANCE,
  VERIFIED_HEALTH_FACILITIES,
} from "@/data/verifiedHealthFacilities";
import coordinates from "@/data/facilityCoordinates.generated.json";

describe("facility list (CMS + HRSA)", () => {
  it("serves every verified facility, none dropped for a missing position", async () => {
    const all = await loadFacilities();
    expect(all.length).toBe(VERIFIED_FACILITY_PROVENANCE.mi_total);
    expect(new Set(all.map((f) => f.facility_type))).toEqual(new Set(["hospital", "fqhc"]));
  });

  it("carries no hand-entered attributes", async () => {
    const [f] = await loadFacilities();
    for (const key of [
      "system_affiliation",
      "telehealth_available",
      "accepting_new_patients",
      "quality_score",
      "specialties",
      "services",
      "website",
    ]) {
      expect(f).not.toHaveProperty(key);
    }
  });

  it("filters by type and county, case-insensitive", async () => {
    const wayneHospitals = await loadFacilities(["hospital"], "wayne");
    expect(wayneHospitals.length).toBeGreaterThan(0);
    expect(wayneHospitals.every((f) => f.facility_type === "hospital" && f.county === "Wayne")).toBe(true);
  });

  it("uses a geocoded position only where the source has none", () => {
    const geocoded = coordinates.coordinates as Record<string, { lat: number; lng: number }>;
    const out = withPositions(VERIFIED_HEALTH_FACILITIES, geocoded);
    out.forEach((f, i) => {
      const src = VERIFIED_HEALTH_FACILITIES[i];
      if (typeof src.lat === "number" && typeof src.lng === "number") {
        expect(f.coordinate_source).toBe("source");
        expect([f.lat, f.lng]).toEqual([src.lat, src.lng]);
      } else if (geocoded[src.id]) {
        expect(f.coordinate_source).toBe("census_geocoder");
      } else {
        expect(f.coordinate_source).toBeNull();
        expect(f.lat).toBeNull();
      }
    });
  });

  it("every geocoded id is a real facility, and positions sit inside Michigan", () => {
    const ids = new Set(VERIFIED_HEALTH_FACILITIES.map((f) => f.id));
    for (const [id, c] of Object.entries(coordinates.coordinates)) {
      expect(ids.has(id)).toBe(true);
      expect(c.lat).toBeGreaterThan(41.6);
      expect(c.lat).toBeLessThan(48.4);
      expect(c.lng).toBeGreaterThan(-90.5);
      expect(c.lng).toBeLessThan(-82.1);
    }
  });

  it("hasPosition rejects null coordinates", () => {
    expect(hasPosition({ latitude: null, longitude: -83 } as never)).toBe(false);
    expect(hasPosition({ latitude: 42.3, longitude: -83 } as never)).toBe(true);
  });
});
