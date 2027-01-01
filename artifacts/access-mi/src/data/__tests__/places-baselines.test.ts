import { describe, expect, it } from "vitest";
import data from "../cdc-places-county.generated.json";
import {
  MI_STATE_AVERAGES,
  US_AVERAGES,
  miAverage,
  usAverage,
} from "@/lib/places-client";
import { computeHealthScore } from "@/lib/health-score";

const { baselines, baselineInputs, counties } = data;

const weighted = (values: number[], population: number[]) =>
  Math.round(
    (values.reduce((s, v, i) => s + v * population[i], 0) /
      population.reduce((s, p) => s + p, 0)) *
      10,
  ) / 10;

describe("Michigan and US PLACES baselines", () => {
  it("recomputes every Michigan figure from the county inputs", () => {
    expect(baselineInputs.countyFips).toHaveLength(83);
    const inputs = baselineInputs.values as Record<string, number[]>;
    for (const [name, m] of Object.entries(baselines.measures)) {
      expect(inputs[m.measureid], name).toHaveLength(83);
      if (m.michigan === null) {
        expect(MI_STATE_AVERAGES[name], name).toBeUndefined();
      } else {
        expect(MI_STATE_AVERAGES[name], name).toBe(
          weighted(inputs[m.measureid], baselineInputs.totalPop18Plus),
        );
      }
      expect(US_AVERAGES[name], name).toBe(m.us);
    }
  });

  it("agrees with the county records the county views read", () => {
    for (const [name, id] of [["Diabetes", "diabetes"], ["Obesity", "obesity"]] as const) {
      const measures = counties.map((c) => c.measures[id].crudePrevalence as number);
      const population = counties.map((c) => c.totalPop18Plus as number);
      expect(MI_STATE_AVERAGES[name]).toBe(weighted(measures, population));
    }
  });

  it("gives the verified values for the comparison rows", () => {
    expect(MI_STATE_AVERAGES["Health Insurance"]).toBe(6.9);
    expect(MI_STATE_AVERAGES["Diabetes"]).toBe(11.9);
    expect(MI_STATE_AVERAGES["Obesity"]).toBe(36.2);
  });

  it("has no Michigan figure for a 65+ measure", () => {
    expect(MI_STATE_AVERAGES["All Teeth Lost"]).toBeUndefined();
    expect(US_AVERAGES["All Teeth Lost"]).toBeDefined();
  });

  it("withholds a figure beside a ZIP estimate from another year", () => {
    expect(miAverage("Diabetes", { year: "2023" })).toBe(11.9);
    expect(miAverage("Diabetes", { year: "2024" })).toBeUndefined();
    expect(miAverage("Diabetes", { year: "2023" }, { year: "2024" })).toBeUndefined();
    expect(miAverage("Diabetes", {})).toBeUndefined();
    expect(miAverage("Diabetes", undefined)).toBe(11.9);
    expect(usAverage("Diabetes", { year: "2024" })).toBeUndefined();
  });

  it("scores a ZIP sitting at every Michigan figure as 50", () => {
    expect(computeHealthScore({ ...MI_STATE_AVERAGES })).toMatchObject({ score: 50 });
  });
});
