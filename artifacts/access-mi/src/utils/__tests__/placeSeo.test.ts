import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import path from "node:path";
import { countyHelpSeo, regionSeo } from "@/utils/placeSeo";
import { facilitiesInCounty } from "@/data/verifiedHealthFacilities";
import { MICHIGAN_REGIONS } from "@/data/michigan-regions";
import { MICHIGAN_COUNTY_NAMES } from "@/data/michigan-county-seats";

describe("countyHelpSeo", () => {
  it("names only the kinds of care site the verified extract holds", () => {
    for (const county of MICHIGAN_COUNTY_NAMES) {
      const sites = facilitiesInCounty(county);
      const { title, description } = countyHelpSeo(county, sites);
      const hasHospital = sites.some((f) => f.type === "hospital");
      const hasCenter = sites.some((f) => f.type === "fqhc");
      expect(title.includes("hospitals")).toBe(hasHospital);
      expect(title.includes("health centers")).toBe(hasCenter);
      expect(title.startsWith(`${county} County, MI local help`)).toBe(true);
      expect(description).toContain("2-1-1");
    }
  });

  it("never promises an MDHHS office or health department listing", () => {
    for (const county of MICHIGAN_COUNTY_NAMES) {
      const { title } = countyHelpSeo(county, facilitiesInCounty(county));
      expect(title).not.toMatch(/office|health department/i);
    }
  });

  it("counts match the extract and read in the singular for one site", () => {
    const sites = facilitiesInCounty("Missaukee");
    const centers = sites.filter((f) => f.type === "fqhc").length;
    const { description } = countyHelpSeo("Missaukee", sites);
    expect(description).toContain(
      centers === 1 ? "1 health center site " : `${centers} health center sites`,
    );
  });

  it("gives every county a distinct title", () => {
    const titles = MICHIGAN_COUNTY_NAMES.map(
      (c) => countyHelpSeo(c, facilitiesInCounty(c)).title,
    );
    expect(new Set(titles).size).toBe(titles.length);
  });
});

describe("regionSeo", () => {
  it("gives each region a distinct title carrying its county count", () => {
    const titles = MICHIGAN_REGIONS.map((r) => regionSeo(r).title);
    expect(new Set(titles).size).toBe(MICHIGAN_REGIONS.length);
    for (const r of MICHIGAN_REGIONS) {
      expect(regionSeo(r).title).toContain(`${r.counties.length} counties`);
      expect(regionSeo(r).title).toMatch(/Michigan/);
    }
  });
});

describe("prerender parity", () => {
  it("prerender-meta.mjs carries the same title templates", () => {
    const script = readFileSync(
      path.resolve(__dirname, "../../../scripts/prerender-meta.mjs"),
      "utf8",
    );
    for (const fragment of [
      "County, MI local help: ${kinds.join(\", \")} and benefits | Access Michigan",
      "County, MI local help: benefits and assistance programs | Access Michigan",
      "counties, health data and local help | Access Michigan",
      "with addresses and phone numbers (CMS, HRSA), ",
      "hospitals and community resources, and a local help page for every county.",
    ]) {
      expect(script).toContain(fragment);
    }
  });
});
