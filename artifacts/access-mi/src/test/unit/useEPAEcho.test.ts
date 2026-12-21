import { describe, expect, it } from "vitest";
import { readCountyFromSnapshot } from "@/hooks/useEPAEcho";
// @ts-expect-error - plain .mjs script without type declarations
import { buildCountyRecord, mergeSnapshot, orderByStaleness, readCountyNames, trimFacility } from "../../../scripts/refresh-epa-echo.mjs";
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

  it("builds a county record from ECHO's summary, keeping unreported counts null", () => {
    const rec = buildCountyRecord(
      { QueryRows: "812", CAARows: "90", V3Rows: "120", FEARows: "", TRIRows: "25" },
      [
        { RegistryID: "1", FacName: "A", FacQtrsWithNC: "4", AIRFlag: "Y", TRIFlag: "Y" },
        { RegistryID: "2", FacName: "B", FacQtrsWithNC: "0" },
        { RegistryID: "3", FacName: "C", FacQtrsWithNC: "9", RCRAFlag: "Y" },
      ],
    );
    expect(rec.summary.total).toBe(812);
    expect(rec.summary.formalAction5yr).toBeNull();
    expect(rec.rowsSampled).toBe(3);
    expect(rec.noncompliant.map((f: { id: string }) => f.id)).toEqual(["3", "1"]);
  });

  it("refuses a summary without a total", () => {
    expect(() => buildCountyRecord({}, [])).toThrow(/QueryRows/);
  });

  it("orders missing counties first, then oldest", () => {
    const order = orderByStaleness(["A", "B", "C"], {
      A: { fetchedAt: "2027-01-05" },
      C: { fetchedAt: "2027-01-01" },
    });
    expect(order).toEqual(["B", "C", "A"]);
  });

  it("keeps previous records and dates the snapshot by its oldest county", () => {
    const m = mergeSnapshot(
      { counties: { A: { fetchedAt: "2027-01-01T00:00:00Z" }, B: { fetchedAt: "2027-01-03T00:00:00Z" } } },
      { B: { summary: { total: 5 } } },
      "2027-01-09T00:00:00Z",
    );
    expect(m.covered).toBe(2);
    expect(m.oldest).toBe("2027-01-01T00:00:00Z");
    expect(m.counties.B.fetchedAt).toBe("2027-01-09T00:00:00Z");
  });

  it("treats a missing noncompliance field as null, not 0", () => {
    expect(trimFacility({ RegistryID: "1" }).qtrsNoncompliance3yr).toBeNull();
  });
});
