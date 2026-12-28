import { describe, it, expect } from "vitest";
import raw from "@/data/mdhhs-county-offices.generated.json";
import { mdhhsOfficesForCounty } from "@/data/mdhhsCountyOffices";
import { MI_COUNTY_FIPS } from "@/data/census-geographies";
import { countyHelpSeo } from "@/utils/placeSeo";
import { facilitiesInCounty } from "@/data/verifiedHealthFacilities";

const COUNTIES = Object.keys(MI_COUNTY_FIPS);

describe("MDHHS county office directory", () => {
  it("covers all 83 counties in the registry", () => {
    expect(COUNTIES).toHaveLength(83);
    for (const county of COUNTIES) {
      expect(mdhhsOfficesForCounty(county).length, county).toBeGreaterThan(0);
    }
  });

  it("copies each office from its own directory entry", () => {
    for (const county of COUNTIES) {
      for (const o of mdhhsOfficesForCounty(county)) {
        expect(o.address, county).toMatch(/, MI \d{5}$/);
        expect(o.phone, county).toMatch(/^\(?\d{3}\)?[ -.]?\d{3}-\d{4}$/);
        expect(o.sourceUrl, county).toMatch(
          /^https:\/\/mdhhs\.michigan\.gov\/CompositeDirPub\/VignetteView\.aspx\?id=\d+$/,
        );
        // Parser leakage from a parent block would bring these words along.
        expect(o.name, county).not.toMatch(/Director|Information Phone|Address/);
      }
    }
  });

  it("records where and when the directory was read", () => {
    expect(raw.provenance.populated).toBe(true);
    expect(raw.provenance.value_label).toBe("VERIFIED");
    expect(raw.provenance.ingested_at).toMatch(/^\d{4}-\d{2}-\d{2}T/);
    expect(raw.provenance.ingest_script).toBe("scripts/refresh-mdhhs-county-offices.mjs");
  });

  it("returns nothing for an unknown county instead of throwing", () => {
    expect(mdhhsOfficesForCounty("constructor")).toEqual([]);
    expect(mdhhsOfficesForCounty("Nowhere")).toEqual([]);
  });

  it("names the office only when one is listed", () => {
    const sites = facilitiesInCounty("Mecosta");
    const offices = mdhhsOfficesForCounty("Mecosta");
    expect(countyHelpSeo("Mecosta", sites, offices).description).toContain("MDHHS office address and phone");
    expect(countyHelpSeo("Mecosta", sites, []).description).not.toContain("MDHHS office address");
    expect(countyHelpSeo("Mecosta", sites, offices).title).toMatch(/office/i);
    expect(countyHelpSeo("Mecosta", sites, []).title).not.toMatch(/office/i);
  });
});
