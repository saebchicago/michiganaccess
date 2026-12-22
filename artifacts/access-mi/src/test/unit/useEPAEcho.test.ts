import { describe, expect, it } from "vitest";
import { readCountyFromSnapshot } from "@/hooks/useEPAEcho";
// @ts-expect-error - plain .mjs script without type declarations
import { buildCountyRecord, buildSnapshot, collectCounties, readCountyFips, readCountyNames, trimFacility } from "../../../scripts/refresh-epa-echo.mjs";
import { readFileSync } from "node:fs";
import path from "node:path";

const populated = {
  provenance: { populated: true, ingested_at: "2027-01-03T10:41:00Z" },
  counties: {
    Bay: {
      summary: {
        total: 812, caa: 90, cwa: 40, rcra: 300, tri: 25,
        noncompliance3yr: 120, formalAction5yr: 18,
      },
      rowsSampled: 100,
      fetchedAt: "2027-01-02T10:41:00Z",
      noncompliant: [
        {
          id: "1", name: "A", address: "1 Main St", city: "Bay City",
          programs: ["CAA"], qtrsNoncompliance3yr: 4, formalActions5yr: 1,
          triReporter: false,
        },
      ],
    },
  },
};

describe("readCountyFromSnapshot", () => {
  it("returns the county-wide summary and the snapshot date", () => {
    const r = readCountyFromSnapshot(populated as never, "Bay");
    expect(r.summary.total).toBe(812);
    expect(r.rowsSampled).toBe(100);
    expect(r.facilities).toHaveLength(1);
    expect(r.asOf).toBe("2027-01-02T10:41:00Z");
  });

  it("throws for a PENDING snapshot instead of returning zeros", () => {
    const pending = { provenance: { populated: false, ingested_at: null }, counties: {} };
    expect(() => readCountyFromSnapshot(pending as never, "Bay")).toThrow(/unavailable/);
  });

  it("throws for a county missing from the snapshot", () => {
    expect(() => readCountyFromSnapshot(populated as never, "Kent")).toThrow(/unavailable/);
  });

  it("the committed snapshot loads without crashing either way", async () => {
    const mod = await import("@/data/epa-echo-county.generated.json");
    const snap = mod.default as never as {
      provenance: { populated: boolean };
      counties: Record<string, unknown>;
    };
    if (snap.provenance.populated) {
      const present = Object.keys(snap.counties);
      expect(present.length).toBeGreaterThan(0);
      for (const c of present) {
        expect(readCountyFromSnapshot(snap as never, c).summary.total).toBeGreaterThanOrEqual(0);
      }
      // A county the rolling refresh has not reached reads as unavailable.
      if (present.length < 83) {
        expect(() => readCountyFromSnapshot(snap as never, "Not A County")).toThrow(/unavailable/);
      }
    } else {
      expect(() => readCountyFromSnapshot(snap as never, "Bay")).toThrow(/unavailable/);
    }
  });
});

describe("refresh-epa-echo.mjs", () => {
  it("reads all 83 counties from the FIPS registry", () => {
    const src = readFileSync(path.resolve(__dirname, "../../data/census-geographies.ts"), "utf8");
    const names = readCountyNames(src);
    expect(names).toHaveLength(83);
    expect(names).toContain("Grand Traverse");
    expect(names).toContain("St. Clair");
  });

  it("builds a county record from that county's rows", () => {
    const rec = buildCountyRecord([
      { REGISTRY_ID: "1", FAC_NAME: "A", FAC_QTRS_WITH_NC: "4", AIR_FLAG: "Y", TRI_FLAG: "Y" },
      { REGISTRY_ID: "2", FAC_NAME: "B", FAC_QTRS_WITH_NC: "0", FAC_FORMAL_ACTION_COUNT: "2" },
      { REGISTRY_ID: "3", FAC_NAME: "C", FAC_QTRS_WITH_NC: "9", RCRA_FLAG: "Y" },
    ]);
    expect(rec.summary).toMatchObject({ total: 3, caa: 1, rcra: 1, tri: 1, noncompliance3yr: 2, formalAction5yr: 1 });
    expect(rec.noncompliant.map((f: { id: string }) => f.id)).toEqual(["3", "1"]);
  });

  const COLS = [
    "REGISTRY_ID", "FAC_NAME", "FAC_STREET", "FAC_CITY", "FAC_STATE", "FAC_COUNTY", "FAC_FIPS_CODE",
    "FAC_ACTIVE_FLAG", "FAC_FORMAL_ACTION_COUNT", "FAC_QTRS_WITH_NC", "AIR_FLAG", "NPDES_FLAG",
    "SDWIS_FLAG", "RCRA_FLAG", "TRI_FLAG",
  ];
  const line = (v: Record<string, string>) =>
    COLS.map((c) => `"${(v[c] ?? "").replace(/"/g, '""')}"`).join(",");
  const csv = [
    COLS.map((c) => `"${c}"`).join(","),
    line({ REGISTRY_ID: "1", FAC_NAME: 'ACME "NORTH", INC', FAC_STREET: "1 MAIN\nSUITE 2", FAC_STATE: "MI", FAC_COUNTY: "SAINT CLAIR COUNTY", FAC_ACTIVE_FLAG: "Y" }),
    line({ REGISTRY_ID: "2", FAC_STATE: "MI", FAC_COUNTY: "", FAC_FIPS_CODE: "26017", FAC_ACTIVE_FLAG: "Y" }),
    line({ REGISTRY_ID: "3", FAC_STATE: "MI", FAC_COUNTY: "BAY", FAC_ACTIVE_FLAG: "N" }),
    line({ REGISTRY_ID: "4", FAC_STATE: "OH", FAC_COUNTY: "BAY", FAC_ACTIVE_FLAG: "Y" }),
    line({ REGISTRY_ID: "5", FAC_STATE: "MI", FAC_COUNTY: "PORTABLE SOURCE", FAC_ACTIVE_FLAG: "Y" }),
  ].join("\r\n");
  const pairs: [string, string][] = [["Bay", "017"], ["St. Clair", "147"]];
  async function* inPieces(text: string) {
    for (let i = 0; i < text.length; i += 7) yield Buffer.from(text.slice(i, i + 7));
  }

  it("reads quoted, multi-line rows split across chunks and places them by county", async () => {
    const got = await collectCounties(inPieces(csv), pairs);
    expect(got.active).toBe(3);
    expect(got.unplaced).toBe(1);
    expect(got.rows.get("Bay")?.map((r: { REGISTRY_ID: string }) => r.REGISTRY_ID)).toEqual(["2"]);
    expect(trimFacility(got.rows.get("St. Clair")![0])).toMatchObject({
      name: 'ACME "NORTH", INC',
      address: "1 MAIN\nSUITE 2",
    });
  });

  it("refuses a file with a missing column or a cut-off quoted field", async () => {
    await expect(collectCounties(inPieces('"REGISTRY_ID"\n'), pairs)).rejects.toThrow(/missing columns/);
    await expect(collectCounties(inPieces(`${csv}\r\n"6","MI`), pairs)).rejects.toThrow(/quoted field/);
  });

  it("writes nothing from a short file or an empty county", async () => {
    const got = await collectCounties(inPieces(csv), pairs);
    expect(() => buildSnapshot(got, "2026-12-22T00:00:00Z")).toThrow(/expected at least/);
    expect(Object.keys(buildSnapshot(got, "2026-12-22T00:00:00Z", 1))).toEqual(["Bay", "St. Clair"]);
    got.rows.set("Bay", []);
    expect(() => buildSnapshot(got, "2026-12-22T00:00:00Z", 1)).toThrow(/Bay County/);
  });

  it("treats a missing noncompliance field as null, not 0", () => {
    expect(trimFacility({ REGISTRY_ID: "1" }).qtrsNoncompliance3yr).toBeNull();
  });

  it("reads a FIPS code for every registry county", () => {
    const src = readFileSync(path.resolve(__dirname, "../../data/census-geographies.ts"), "utf8");
    expect(readCountyFips(src)).toHaveLength(83);
  });
});
