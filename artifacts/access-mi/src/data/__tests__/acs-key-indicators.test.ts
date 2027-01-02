import { describe, expect, it } from "vitest";
import places from "@/data/cdc-places-zcta.generated.json";
import {
  COUNTY_CROSS_DOMAIN,
  CROSS_DOMAIN_METRIC_META,
  MI_STATE_AVERAGES,
} from "@/data/cross-domain-indicators";
import { IMPACT_STORIES } from "@/data/impactStories";
import type { CensusACSResponse } from "@/hooks/useCensusACS";
import { bachelorsOrHigher } from "@/lib/acsAttainment";
import { MI_STATE_BENCHMARKS } from "@/data/state-benchmarks";
import { ZIP_QUICKSTATS, reliableMedianIncome } from "@/data/zip-quickstats";
import { STATE_AVERAGES } from "@/models/Place";

// Values below were read from the Census ACS 2020-2024 5-Year Summary File
// (www2.census.gov, acsdt5y2024-<table>.dat).
describe("ACS figures match the published files", () => {
  it("labels every ACS metric with the 2020-2024 vintage", () => {
    for (const key of ["medianIncome", "povertyRate", "medianRent", "rentBurden", "vehicleAccess", "commuteTime"] as const) {
      expect(CROSS_DOMAIN_METRIC_META[key].vintage).toBe("2020-2024");
    }
  });

  it("covers 83 counties with no missing ACS value", () => {
    const rows = Object.values(COUNTY_CROSS_DOMAIN);
    expect(rows).toHaveLength(83);
    for (const r of rows) {
      for (const v of [r.medianIncome, r.povertyRate, r.medianRent, r.rentBurden, r.vehicleAccess, r.commuteTime]) {
        expect(v).not.toBeNull();
      }
    }
  });

  it("pins Wayne County", () => {
    const wayne = COUNTY_CROSS_DOMAIN.Wayne;
    expect(wayne.medianIncome).toBe(60539); // B19013_001E, 0500000US26163
    expect(wayne.medianRent).toBe(1132); // B25064_001E
    expect(wayne.povertyRate).toBe(20.8); // B17001_002E 364882 / _001E 1754502
    expect(wayne.commuteTime).toBe(24.7); // B08013_001E 15684400 / B08303_001E 634345
  });

  it("uses the Michigan row everywhere a state figure is shown", () => {
    expect(MI_STATE_BENCHMARKS.medianIncome).toBe(72875); // B19013_001E, 0400000US26
    expect(MI_STATE_BENCHMARKS.povertyRate).toBe(13.2); // B17001_002E / _001E
    expect(MI_STATE_BENCHMARKS.bachelorRate).toBe(32.4); // B15003_022E..025E / _001E
    expect(MI_STATE_AVERAGES.medianIncome).toBe(MI_STATE_BENCHMARKS.medianIncome);
    expect(STATE_AVERAGES.medianIncome.value).toBe(MI_STATE_BENCHMARKS.medianIncome);
    expect(MI_STATE_AVERAGES.medianRent).toBe(1129); // B25064_001E
  });

  it("pins ZIP quick stats and holds back an unreliable median", () => {
    expect(ZIP_QUICKSTATS["48201"].medianIncome).toBe(24749); // B19013_001E, 860Z200US48201
    expect(ZIP_QUICKSTATS["48502"].medianIncome).toBe(50000); // B19013_001E, 860Z200US48502
    expect(ZIP_QUICKSTATS["48502"].medianIncomeMoe).toBe(27234); // B19013_001M
    expect(reliableMedianIncome("48502")).toBeNull();
    expect(reliableMedianIncome("48201")).toBe(24749);
  });

  it("publishes no figure for columns that cannot be reproduced", () => {
    for (const r of [...Object.values(COUNTY_CROSS_DOMAIN), MI_STATE_AVERAGES]) {
      expect([r.hsGradRate, r.unemploymentRate, r.violentCrimeRate, r.drinkingWaterCompliance]).toEqual([
        null, null, null, null,
      ]);
    }
    for (const q of Object.values(ZIP_QUICKSTATS)) {
      expect([q.gradRate, q.propTaxEst, q.cityTax]).toEqual([null, null, null]);
    }
  });

  it("shows the ZIP story diabetes estimates from the CDC PLACES ZCTA file", () => {
    const story = IMPACT_STORIES.find((s) => s.id === "seven-mile-divide")!;
    for (const zcta of ["48204", "48236"]) {
      const row = places.zctas.find((z) => z.zcta5 === zcta)!;
      const stat = story.stats.find((s) => s.label === `Diabetes (${zcta})`)!;
      expect(stat.value).toBe(`${row.measures.diabetes!.crudePrevalence!.toFixed(1)}%`);
    }
  });

  it("drops the unsupported AGI multiple from the ZIP story", () => {
    const story = JSON.stringify(IMPACT_STORIES);
    expect(story).not.toContain("5.8x");
    expect(story).toContain("$128,242"); // B19013_001E, 860Z200US48236
    expect(story).toContain("$34,468"); // B19013_001E, 860Z200US48204
  });
});

describe("live bachelor's degree or higher", () => {
  const table = (cells: Record<string, number>) =>
    ({ tables: { B15003: { name: "B15003", variables: cells } } }) as unknown as CensusACSResponse;

  it("adds bachelor's through doctorate, and refuses a partial sum", () => {
    const cells = { B15003_022E: 10, B15003_023E: 5, B15003_024E: 2, B15003_025E: 1 };
    expect(bachelorsOrHigher(table(cells))).toBe(18);
    const { B15003_024E: _dropped, ...partial } = cells;
    expect(bachelorsOrHigher(table(partial))).toBeNull();
  });
});
