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

describe("civicQueryEngine - state names inside Michigan place names", () => {
  it.each([
    ["poverty in Washington Township, Macomb County", "Macomb"],
    ["poverty in Texas Township, Kalamazoo County", "Kalamazoo"],
    ["poverty in Oregon Township, Lapeer County", "Lapeer"],
    ["poverty on Washington Avenue in Bay County", "Bay"],
    ["poverty in Virginia Park, Wayne County", "Wayne"],
    ["poverty in Wayne County, MI", "Wayne"],
    ["how does Wayne County compare to Ohio", "Wayne"],
  ])("%s resolves to %s", (q, county) => {
    expect(queryCivicData(q).county).toBe(county);
  });

  it.each([
    "poverty in Wayne County, Ohio",
    "poverty in Wayne County OH",
    "poverty in Lake County, IL",
    "poverty in Cook County, Illinois",
    "poverty in Ottawa, Ontario",
    "poverty in Ohio",
  ])("%s returns the out-of-state gap", (q) => {
    const a = queryCivicData(q);
    expect(a.headline).toMatch(/Michigan only/);
    expect(a.county).toBeNull();
    expect(a.dataPoints).toEqual([]);
  });
});

describe("civicQueryEngine - places that share a county's name", () => {
  it.each([
    "poverty in Fort Wayne",
    "poverty in Cass City",
    "poverty in Port Huron",
    "poverty in Houghton Lake",
    "poverty in St. Clair Shores",
    "poverty in Clinton Township",
    "poverty in Clinton Charter Township",
    "poverty in Mason",
    "poverty in Van Buren Township",
    "poverty on Saginaw Bay",
    "poverty on Grand Traverse Bay",
    "poverty near Lake Huron",
    "poverty on Lake St. Clair",
    "poverty on Jackson Street",
    "poverty in Livingston Parish",
    "poverty in St. Joseph",
    "poverty in Oscoda",
    "poverty in Otsego",
  ])("%s asks for a county", (q) => {
    const a = queryCivicData(q);
    expect(a.county).toBeNull();
    expect(a.dataPoints).toEqual([]);
  });

  it.each([
    ["poverty in Mason County", "Mason"],
    ["poverty in Oscoda County", "Oscoda"],
    ["poverty in Houghton Lake, Roscommon County", "Roscommon"],
    ["poverty in Clinton Township, Macomb County", "Macomb"],
    ["poverty in Saginaw County", "Saginaw"],
    ["poverty in Huron", "Huron"],
  ])("%s resolves to %s", (q, county) => {
    expect(detectCounty(q)).toBe(county);
  });
});

describe("civicQueryEngine - ALICE share label and year", () => {
  const share = (question: string) =>
    queryCivicData(question).dataPoints.find((p) => /ALICE/.test(p.label))!;
  const record = alice.getALICEByCounty("Wayne")!;

  it.each([
    "food insecurity in Wayne County",
    "Economic hardship in Wayne County",
  ])("%s reads label and year from the data record", (q) => {
    expect(share(q).valueLabel).toBe(record.valueLabel);
    expect(share(q).vintage).toBe(String(record.year));
  });

  it("does the same for the statewide fallback", () => {
    const spy = vi.spyOn(alice, "getALICEByCounty").mockReturnValue(undefined);
    const point = share("food insecurity in Wayne County");
    spy.mockRestore();
    expect(point.valueLabel).toBe(alice.MICHIGAN_ALICE_STATEWIDE.valueLabel);
    expect(point.vintage).toBe(String(alice.MICHIGAN_ALICE_STATEWIDE.year));
  });
});

describe("civicQueryEngine - Michigan places named like states", () => {
  it.each([
    ["Kent County Wyoming poverty", "Kent"],
    ["poverty in Wyoming, Kent County", "Kent"],
    ["poverty in Kent County, Michigan near Wyoming", "Kent"],
  ])("%s resolves to %s", (q, county) => {
    expect(queryCivicData(q).county).toBe(county);
  });

  it.each([
    "poverty in Wyoming",
    "poverty in Wyoming, MI",
    "poverty in Wyoming, Michigan",
    "poverty in Washington, MI",
    "poverty in Texas",
    "poverty in Oregon",
    "poverty in Virginia",
  ])("%s asks for a county instead of refusing", (q) => {
    const a = queryCivicData(q);
    expect(a.county).toBeNull();
    expect(a.headline).toBe("Specify a Michigan county to get data");
  });

  it.each(["poverty in Kent County, Wyoming", "poverty in Kent County WY"])(
    "%s is still out of state",
    (q) => {
      expect(queryCivicData(q).headline).toMatch(/Michigan only/);
    },
  );
});

describe("civicQueryEngine - two places in one question", () => {
  it.each([
    ["Wayne County, Michigan vs Lucas County, Ohio", "Wayne", /Lucas County, Ohio is outside/],
    ["How does Michigan's Wayne County compare to Cook County, Illinois?", "Wayne", /Cook County, Illinois is outside/],
    ["poverty in Wayne County, Ohio and Oakland County", "Oakland", /Wayne County, Ohio is outside/],
    ["How does Wayne County compare to Ohio", "Wayne", /Ohio is outside/],
  ])("%s answers %s and names the other as outside coverage", (q, county, note) => {
    const a = queryCivicData(q);
    expect(a.county).toBe(county);
    expect(a.dataPoints.length).toBeGreaterThan(0);
    expect(a.narrative).toMatch(note);
  });

  it.each([
    ["poverty in Kent County or Ottawa County", ["Kent", "Ottawa"]],
    ["poverty in Kent and Ottawa counties", ["Kent", "Ottawa"]],
    ["Bay and Midland counties poverty", ["Bay", "Midland"]],
    ["poverty in Kalamazoo and St. Joseph counties", ["Kalamazoo", "St. Joseph"]],
    ["poverty in Washtenaw, Livingston and Wayne counties", ["Washtenaw", "Livingston", "Wayne"]],
  ])("%s says which county was left out", (q, named) => {
    const a = queryCivicData(q);
    expect(named).toContain(a.county);
    expect(a.narrative).toContain(`This answer covers ${a.county} County only`);
    for (const other of named.filter((c) => c !== a.county)) {
      expect(a.narrative).toContain(`${other} County`);
    }
  });

  it("adds no such sentence for one county", () => {
    expect(queryCivicData("poverty in Wayne County").narrative).not.toMatch(/covers Wayne County only|outside AccessMI/);
  });
});
