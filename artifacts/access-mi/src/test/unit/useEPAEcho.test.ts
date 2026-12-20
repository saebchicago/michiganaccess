import { afterEach, describe, expect, it, vi } from "vitest";
import { fetchECHOFacilities, mapECHOFacility } from "@/hooks/useEPAEcho";

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });
}

afterEach(() => vi.unstubAllGlobals());

describe("mapECHOFacility", () => {
  it("maps ECHO All Media fields and keeps unreported counts as null", () => {
    const f = mapECHOFacility(
      {
        RegistryID: "110000000001",
        FacName: "Example Plant",
        FacStreet: "1 Main St",
        FacCity: "Bay City",
        FacLat: "43.59",
        FacLong: "-83.88",
        AIRFlag: "Y",
        NPDESFlag: "N",
        RCRAFlag: "Y",
        SDWISFlag: null,
        TRIFlag: "Y",
        FacQtrsWithNC: "4",
        FacFormalActionCount: "NA",
      },
      "Bay",
    );
    expect(f.programs).toEqual(["CAA", "RCRA"]);
    expect(f.qtrsNoncompliance3yr).toBe(4);
    expect(f.formalActions5yr).toBeNull();
    expect(f.inspections5yr).toBeNull();
    expect(f.triReporter).toBe(true);
    expect(f.lat).toBeCloseTo(43.59);
  });

  it("treats a 0,0 coordinate as missing, not as a location", () => {
    const f = mapECHOFacility({ FacLat: "0", FacLong: "0" }, "Bay");
    expect(f.lat).toBeNull();
    expect(f.lon).toBeNull();
  });
});

describe("fetchECHOFacilities", () => {
  it("returns the county-wide summary, not a count of returned rows", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        jsonResponse({
          summary: {
            total: 812,
            caa: 90,
            cwa: 40,
            rcra: 300,
            tri: 25,
            noncompliance3yr: 120,
            formalAction5yr: 18,
          },
          facilities: [{ RegistryID: "1", FacName: "A" }],
        }),
      ),
    );
    const r = await fetchECHOFacilities("Bay");
    expect(r.summary.total).toBe(812);
    expect(r.summary.noncompliance3yr).toBe(120);
    expect(r.facilities).toHaveLength(1);
  });

  it("throws on an upstream error instead of returning zeros", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => jsonResponse({ error: "EPA ECHO upstream error" }, 502)),
    );
    await expect(fetchECHOFacilities("Bay")).rejects.toThrow(/unavailable/);
  });

  it("throws when the response has no county total", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => jsonResponse({ summary: {}, facilities: [] })),
    );
    await expect(fetchECHOFacilities("Bay")).rejects.toThrow(/unavailable/);
  });

  it("throws when a 200 carries HTML", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(
        async () =>
          new Response("<html></html>", {
            status: 200,
            headers: { "content-type": "text/html" },
          }),
      ),
    );
    await expect(fetchECHOFacilities("Bay")).rejects.toThrow(/unavailable/);
  });
});
