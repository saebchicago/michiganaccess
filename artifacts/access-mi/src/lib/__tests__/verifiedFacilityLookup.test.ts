import { describe, expect, it } from "vitest";
import {
  facilitiesInCounty,
  facilityDedupeKey,
  loadVerifiedFacilities,
  searchVerifiedFacilities,
  verifiedWithCoordinates,
} from "../verifiedFacilityLookup";
import { VERIFIED_FACILITY_PROVENANCE } from "@/data/verifiedHealthFacilities";

describe("verifiedFacilityLookup", () => {
  it("loads the whole verified list", async () => {
    const list = await loadVerifiedFacilities();
    expect(list.length).toBe(VERIFIED_FACILITY_PROVENANCE.mi_total);
  });

  it("returns a county's facilities, hospitals first, case-insensitive", async () => {
    const list = await loadVerifiedFacilities();
    const wayne = facilitiesInCounty(list, "wayne", 10);
    expect(wayne.length).toBe(10);
    expect(wayne.every((f) => f.county === "Wayne")).toBe(true);
    const firstClinic = wayne.findIndex((f) => f.type !== "hospital");
    if (firstClinic !== -1)
      expect(wayne.slice(firstClinic).every((f) => f.type !== "hospital")).toBe(true);
  });

  it("searches by name, city and county, name matches first", async () => {
    const list = await loadVerifiedFacilities();
    expect(searchVerifiedFacilities(list, "")).toEqual([]);
    expect(searchVerifiedFacilities(list, "zzzz-no-such-place")).toEqual([]);
    const first = list[0];
    const hits = searchVerifiedFacilities(list, first.name.slice(0, 8).toUpperCase(), null, 50);
    expect(hits.some((f) => f.id === first.id)).toBe(true);
    const inCounty = searchVerifiedFacilities(list, "zzzz-no-such-place", "Wayne", 5);
    expect(inCounty.length).toBe(5);
    expect(inCounty.every((f) => f.county === "Wayne")).toBe(true);
  });

  it("keeps only facilities with published coordinates", async () => {
    const list = await loadVerifiedFacilities();
    const located = verifiedWithCoordinates(list);
    expect(located.length).toBeGreaterThan(0);
    expect(located.length).toBeLessThanOrEqual(list.length);
    for (const f of located) {
      expect(f.lat).toBeGreaterThan(41);
      expect(f.lat).toBeLessThan(49);
      expect(f.lng).toBeGreaterThan(-91);
      expect(f.lng).toBeLessThan(-82);
    }
  });

  it("builds the same key for differently punctuated names", () => {
    expect(facilityDedupeKey("Alcona Health Center", "Lincoln")).toBe(
      facilityDedupeKey(" alcona  health-center ", "LINCOLN"),
    );
  });
});
