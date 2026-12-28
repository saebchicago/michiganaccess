import { describe, expect, it } from "vitest";
// @ts-expect-error plain .mjs ingest helper, no type declarations
import { parseCountyRows } from "../../../scripts/lib/acs-summary-file.mjs";
import { HRSA_HPSA_COUNTY_PROVENANCE, getHpsaForCountyName } from "@/data/hrsa-hpsa-county";
import { ACS_BROADBAND_COUNTY_PROVENANCE } from "@/data/acs-broadband-county";

const FILE = [
  "GEO_ID|B28002_E001|B28002_M001|B28002_E004|B28002_M004",
  "0400000US26|900|9|800|8",
  "0500000US26001|100|5|80|4",
  "0500000US26163|200|6|-666666666|-222222222",
  "0500000US27001|300|7|250|5",
  "",
].join("\n");

describe("ACS summary file parser", () => {
  it("keeps only the state's counties and maps columns to API names", () => {
    const rows = parseCountyRows(FILE, ["B28002_001E", "B28002_004E", "B28002_004M"], "26");
    expect([...rows.keys()]).toEqual(["26001", "26163"]);
    expect(rows.get("26001").get("B28002_004E")).toBe(80);
    expect(rows.get("26001").get("B28002_004M")).toBe(4);
  });

  it("turns Census negative sentinels into null, never a value", () => {
    const rows = parseCountyRows(FILE, ["B28002_004E", "B28002_004M"], "26");
    expect(rows.get("26163").get("B28002_004E")).toBeNull();
    expect(rows.get("26163").get("B28002_004M")).toBeNull();
  });

  it("fails on a missing column instead of guessing", () => {
    expect(() => parseCountyRows(FILE, ["B28002_099E"], "26")).toThrow(/Schema drift/);
  });
});

describe("published county figures", () => {
  it("broadband uses the any-type column, not cable/fiber/DSL only", () => {
    expect(ACS_BROADBAND_COUNTY_PROVENANCE.numerator_variable).toBe("B28002_004E");
  });

  it("HRSA designations are counted once each, not once per census tract", () => {
    const wayne = getHpsaForCountyName("Wayne")!.disciplines.primaryCare;
    const state = HRSA_HPSA_COUNTY_PROVENANCE.per_discipline.find((d) => d.disciplineId === "primaryCare")!;
    expect(wayne.designatedHpsas).toBeLessThanOrEqual(state.miDesignatedHpsas);
    expect(wayne.designatedHpsas).toBeLessThan(100);
    expect(wayne.shortageFte).toBeLessThan(1000);
  });
});
