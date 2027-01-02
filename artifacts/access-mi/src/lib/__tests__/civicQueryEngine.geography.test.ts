import { describe, expect, it, vi } from "vitest";
import { detectCounty, queryCivicData } from "@/lib/civicQueryEngine";
import { COUNTY_PROFILES } from "@/data/michigan-county-profiles";
import { getCountyCrossDomainStrict } from "@/data/cross-domain-indicators";
import { getAcsSdohValue } from "@/data/acs-sdoh-county";
import * as alice from "@/data/aliceData";

const poverty = (question: string) =>
  queryCivicData(question).dataPoints.find((p) => p.label === "Poverty rate");

describe("civicQueryEngine - county names match whole words only", () => {
  it.each([
    "poverty near the Great Lakes",
    "poverty in the Great Lake region",
    "poverty along the lake shore",
    "poverty in Lakeview",
    "poverty around Green Bay",
    "poverty on Whitefish Bay",
    "poverty in Bay City",
    "poverty in Bayport",
    "poverty among iron workers",
    "poverty in Ironwood",
    "poverty in Eau Claire",
    "poverty in Clarence",
    "poverty in Kentucky",
  ])("%s names no county", (q) => {
    expect(detectCounty(q)).toBeNull();
    const a = queryCivicData(q);
    expect(a.county).toBeNull();
    expect(a.dataPoints).toEqual([]);
    expect(a.confidence).toBe("none");
  });

  it.each([
    ["poverty in Lake County", "Lake"],
    ["poverty in Bay County", "Bay"],
    ["poverty in Iron County", "Iron"],
    ["Economic hardship in Lake", "Lake"],
    ["poverty in Clare County", "Clare"],
    ["poverty in Grand Traverse County", "Grand Traverse"],
    ["poverty in St. Clair County", "St. Clair"],
    ["poverty in St Clair County", "St. Clair"],
    ["poverty in Saint Joseph County", "St. Joseph"],
    ["poverty in St. Joseph County", "St. Joseph"],
    ["Wayne County's poverty rate", "Wayne"],
    ["poverty in Van Buren County", "Van Buren"],
  ])("%s resolves to %s", (q, county) => {
    expect(detectCounty(q)).toBe(county);
  });

  it("says so when the county named is in another state", () => {
    const a = queryCivicData("poverty in Wayne County, Ohio");
    expect(a.county).toBeNull();
    expect(a.dataPoints).toEqual([]);
    expect(a.headline).toMatch(/Michigan only/);
  });
});

describe("civicQueryEngine - one sourced poverty rate", () => {
  it("gives Wayne County the same ACS value on every path", () => {
    const value = `${getAcsSdohValue("Wayne", "povertyPct")!.toFixed(1)}%`;
    for (const q of [
      "What is driving food insecurity in Wayne County?",
      "Economic hardship in Wayne County",
      "Tell me about Wayne County",
    ]) {
      expect(poverty(q)?.value, q).toBe(value);
    }
  });

  it("states source, period and geography in the answer", () => {
    for (const q of [
      "food insecurity in Wayne County",
      "Economic hardship in Wayne County",
      "Tell me about Wayne County",
    ]) {
      const { narrative } = queryCivicData(q);
      expect(narrative, q).toContain("20.8%");
      expect(narrative, q).toContain("Wayne County, Michigan");
      expect(narrative, q).toContain("ACS 5-Year 2020-2024");
    }
  });

  it("has county rows for every county, so no statewide average stands in", () => {
    for (const county of Object.keys(COUNTY_PROFILES)) {
      expect(getCountyCrossDomainStrict(county), county).not.toBeNull();
      expect(getAcsSdohValue(county, "povertyPct"), county).not.toBeNull();
      expect(alice.getALICEByCounty(county), county).toBeDefined();
    }
  });

  it("does not word a statewide ALICE fallback as the county's", () => {
    const spy = vi.spyOn(alice, "getALICEByCounty").mockReturnValue(undefined);
    const { narrative } = queryCivicData("food insecurity in Wayne County");
    spy.mockRestore();
    expect(narrative).toMatch(/statewide, not a Wayne County figure/);
  });
});
