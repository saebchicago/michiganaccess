/**
 * Unit tests for the data proxies ported from Supabase to Netlify Functions:
 * the shared upstream fetch (host allowlist, manual redirects re-validated,
 * size cap, timeout), the GET origin guard, and each function's input
 * validation. Upstreams are fake fetches; nothing touches the network.
 */
import { describe, it, expect, vi } from "vitest";

import {
  UpstreamError,
  fetchAllowed,
  hostAllowed,
} from "../../../../../netlify/functions/_shared/upstream.mjs";
import { handle as arcgis } from "../../../../../netlify/functions/arcgis-proxy.mjs";
import { handle as airnow, parseReportingArea } from "../../../../../netlify/functions/airnow-proxy.mjs";
import { buildCdcUrl, handle as cdc } from "../../../../../netlify/functions/cdc-proxy.mjs";
import { buildNpiUrl, handle as npi } from "../../../../../netlify/functions/npi-proxy.mjs";
import { handle as gtfs, extractVehicles } from "../../../../../netlify/functions/gtfs-rt-proxy.mjs";
import { handle as census, parseQuery } from "../../../../../netlify/functions/census-acs-proxy.mjs";
import { handle as chna, nullCensusSentinels } from "../../../../../netlify/functions/chna-data-proxy.mjs";
import { allocate, handle as dual } from "../../../../../netlify/functions/dual-eligible-exposure.mjs";
import { handle as outage } from "../../../../../netlify/functions/outage-proxy.mjs";

const get = (path: string, headers: Record<string, string> = {}, method = "GET") =>
  new Request(`https://accessmi.org/.netlify/functions/${path}`, { method, headers });

const jsonResp = (body: unknown, init: ResponseInit = {}) =>
  new Response(JSON.stringify(body), {
    status: 200,
    headers: { "content-type": "application/json" },
    ...init,
  });

describe("fetchAllowed", () => {
  it("matches hosts exactly or as subdomains, never as substrings", () => {
    expect(hostAllowed("services1.arcgis.com", ["services1.arcgis.com"])).toBe(true);
    expect(hostAllowed("api.ddot.info", ["ddot.info"])).toBe(true);
    expect(hostAllowed("evilddot.info", ["ddot.info"])).toBe(false);
    expect(hostAllowed("ddot.info.evil.example", ["ddot.info"])).toBe(false);
  });

  it("refuses disallowed hosts and non-https before any request", async () => {
    const f = vi.fn();
    await expect(fetchAllowed("https://evil.example/x", { allowedHosts: ["a.gov"], fetchImpl: f })).rejects.toBeInstanceOf(UpstreamError);
    await expect(fetchAllowed("http://a.gov/x", { allowedHosts: ["a.gov"], fetchImpl: f })).rejects.toBeInstanceOf(UpstreamError);
    await expect(fetchAllowed("https://u:p@a.gov/x", { allowedHosts: ["a.gov"], fetchImpl: f })).rejects.toBeInstanceOf(UpstreamError);
    expect(f).not.toHaveBeenCalled();
  });

  it("uses redirect: manual and re-validates every hop", async () => {
    const f = vi
      .fn()
      .mockResolvedValueOnce(new Response(null, { status: 302, headers: { location: "https://b.a.gov/next" } }))
      .mockResolvedValueOnce(new Response("ok", { status: 200 }));
    const r = await fetchAllowed("https://a.gov/x", { allowedHosts: ["a.gov"], fetchImpl: f });
    expect(r.text()).toBe("ok");
    expect(f.mock.calls[0][1].redirect).toBe("manual");
    expect(f.mock.calls[1][0]).toBe("https://b.a.gov/next");

    const evil = vi.fn().mockResolvedValueOnce(
      new Response(null, { status: 301, headers: { location: "https://169.254.169.254/latest" } }),
    );
    await expect(fetchAllowed("https://a.gov/x", { allowedHosts: ["a.gov"], fetchImpl: evil })).rejects.toThrow(/allowlist/);
    expect(evil).toHaveBeenCalledTimes(1);
  });

  it("caps redirects", async () => {
    const loop = vi.fn(async () => new Response(null, { status: 302, headers: { location: "https://a.gov/again" } }));
    await expect(fetchAllowed("https://a.gov/x", { allowedHosts: ["a.gov"], fetchImpl: loop })).rejects.toThrow(/redirect/);
    expect(loop.mock.calls.length).toBeLessThanOrEqual(4);
  });

  it("caps response size by header and while streaming", async () => {
    const big = vi.fn(async () => new Response("x".repeat(100), { status: 200, headers: { "content-length": "100" } }));
    await expect(fetchAllowed("https://a.gov/", { allowedHosts: ["a.gov"], maxBytes: 10, fetchImpl: big })).rejects.toThrow(/too large/);
    const streamed = vi.fn(async () => new Response(
          new ReadableStream<Uint8Array>({
            start(c) {
              c.enqueue(new TextEncoder().encode("y".repeat(100)));
              c.close();
            },
          }),
          { status: 200 },
        ));
    await expect(fetchAllowed("https://a.gov/", { allowedHosts: ["a.gov"], maxBytes: 10, fetchImpl: streamed })).rejects.toThrow(/too large/);
  });

  it("times out", async () => {
    const hang = vi.fn(
      (_url: string, init: RequestInit) =>
        new Promise<Response>((_, reject) =>
          init.signal?.addEventListener("abort", () => reject(new Error("aborted"))),
        ),
    );
    await expect(fetchAllowed("https://a.gov/", { allowedHosts: ["a.gov"], timeoutMs: 20, fetchImpl: hang })).rejects.toThrow(/timed out/);
  });
});

describe("GET proxy guard", () => {
  it("serves same-origin (no Origin) and accessmi.org, refuses other origins and methods", async () => {
    const f = vi.fn(async () => jsonResp({ type: "FeatureCollection", features: [] }));
    expect((await arcgis(get("arcgis-proxy?layer=ddot-routes"), { fetch: f, env: {} })).status).toBe(200);
    const ok = await arcgis(get("arcgis-proxy?layer=pfas-sites", { origin: "https://www.accessmi.org" }), { fetch: f, env: {} });
    expect(ok.headers.get("access-control-allow-origin")).toBe("https://www.accessmi.org");
    const bad = await arcgis(get("arcgis-proxy?layer=pfas-sites", { origin: "https://evil.example" }), { fetch: f, env: {} });
    expect(bad.status).toBe(403);
    expect(bad.headers.get("access-control-allow-origin")).toBeNull();
    expect((await arcgis(get("arcgis-proxy?layer=pfas-sites", {}, "POST"), { fetch: f, env: {} })).status).toBe(405);
  });
});

describe("arcgis-proxy", () => {
  it("serves only catalog layers; the ?url= passthrough is gone", async () => {
    const f = vi.fn(async () => jsonResp({}));
    const r = await arcgis(get("arcgis-proxy?url=https://services1.arcgis.com/anything"), { fetch: f, env: {} });
    expect(r.status).toBe(400);
    expect((await arcgis(get("arcgis-proxy?layer=__proto__"), { fetch: f, env: {} })).status).toBe(400);
    expect(f).not.toHaveBeenCalled();
  });

  it("surfaces upstream failure as 502 rather than an empty map", async () => {
    const f = vi.fn(async () => new Response("down", { status: 503 }));
    const r = await arcgis(get("arcgis-proxy?layer=mdot-workzones"), { fetch: f, env: {} });
    expect(r.status).toBe(502);
  });
});

describe("airnow-proxy", () => {
  it("never invents readings: no real data means 503, not random AQI", async () => {
    const f = vi.fn(async () => new Response("unavailable", { status: 401 }));
    const err = vi.spyOn(console, "error").mockImplementation(() => {});
    const r = await airnow(get("airnow-proxy"), { fetch: f, env: {} });
    err.mockRestore();
    expect(r.status).toBe(503);
    const body = await r.json();
    expect(body.stations).toEqual([]);
  });

  it("only reports reporting areas that carry a published value", () => {
    expect(parseReportingArea("a|Lansing|MI|x|x|x|x|42|x|x\nb|Flint|MI|x|x|x|x|0|x|x")).toEqual({ lansing: 42 });
  });
});

describe("cdc-proxy", () => {
  it("keeps the Michigan filter and sanitizes measure and limit", () => {
    const u = new URL(buildCdcUrl("places-county", "OBESITY'; drop", "5000")!);
    expect(u.hostname).toBe("data.cdc.gov");
    expect(u.searchParams.get("$where")).toBe("stateabbr='MI' AND measure='OBESITY drop'");
    expect(u.searchParams.get("$limit")).toBe("200");
    expect(buildCdcUrl("nope", "", "")).toBeNull();
  });

  it("returns 502 with a fallback flag on upstream failure", async () => {
    const err = vi.spyOn(console, "error").mockImplementation(() => {});
    const r = await cdc(get("cdc-proxy?dataset=places-county"), { fetch: vi.fn(async () => new Response("x", { status: 500 })), env: {} });
    err.mockRestore();
    expect(r.status).toBe(502);
    expect((await r.json()).fallback).toBe(true);
  });
});

describe("npi-proxy", () => {
  it("forwards only documented NPPES parameters", () => {
    const u = new URL(buildNpiUrl("?state=MI&limit=50&last_name=Smith&callback=x&version=1.0&url=https://evil.example"));
    expect(u.hostname).toBe("npiregistry.cms.hhs.gov");
    expect(u.searchParams.get("version")).toBe("2.1");
    expect(u.searchParams.getAll("version")).toHaveLength(1);
    expect(u.searchParams.get("last_name")).toBe("Smith");
    expect(u.searchParams.has("callback")).toBe(false);
    expect(u.searchParams.has("url")).toBe(false);
  });

  it("passes the registry body and status through", async () => {
    const f = vi.fn(async () => jsonResp({ result_count: 0, results: [] }));
    const r = await npi(get("npi-proxy?state=MI&number=1234567890"), { fetch: f, env: {} });
    expect(r.status).toBe(200);
    expect((await r.json()).result_count).toBe(0);
  });
});

describe("gtfs-rt-proxy", () => {
  it("rejects unknown feeds", async () => {
    const r = await gtfs(get("gtfs-rt-proxy?feed=constructor"), { fetch: vi.fn(), env: {} });
    expect(r.status).toBe(400);
  });

  it("decodes a vehicle position from GTFS-RT protobuf", () => {
    // entity(2){ id(1)="v1", vehicle(4){ position(2){ lat(1)=42.5f, lon(2)=-83.25f } } }
    const f32 = (n: number) => {
      const b = new Uint8Array(4);
      new DataView(b.buffer).setFloat32(0, n, true);
      return [...b];
    };
    const position = [0x0d, ...f32(42.5), 0x15, ...f32(-83.25)];
    const vehicle = [0x12, position.length, ...position];
    const entity = [0x0a, 2, 0x76, 0x31, 0x22, vehicle.length, ...vehicle];
    const feed = new Uint8Array([0x12, entity.length, ...entity]);
    const v = extractVehicles(feed, "Test", "#000");
    expect(v).toHaveLength(1);
    expect(v[0]).toMatchObject({ id: "v1", latitude: 42.5, longitude: -83.25 });
  });

  it("does not throw on truncated input", () => {
    expect(extractVehicles(new Uint8Array([0x12, 0x7f, 0x01]), "T", "#000")).toEqual([]);
  });
});

describe("census-acs-proxy", () => {
  const sp = (q: string) => new URLSearchParams(q);

  it("validates every value that reaches the Census URL", () => {
    expect(parseQuery(sp("tables=B19013&geoType=county&geoFips=163&year=2024")).ok).toBe(true);
    expect(parseQuery(sp("tables=B19013&geoType=tract&geoFips=163:500100")).ok).toBe(true);
    expect(parseQuery(sp("tables=")).ok).toBe(false);
    expect(parseQuery(sp("tables=B19013&geoFips=163%26key%3Dx")).ok).toBe(false);
    expect(parseQuery(sp("tables=B19013&year=2024/../x")).ok).toBe(false);
    expect(parseQuery(sp("tables=B19013&dataset=dec/pl")).ok).toBe(false);
    expect(parseQuery(sp("tables=B19013&geoType=nation")).ok).toBe(false);
  });

  it("requires CENSUS_API_KEY and never makes a keyless call", async () => {
    const f = vi.fn();
    const r = await census(get("census-acs-proxy?tables=B19013"), { fetch: f, env: {} });
    expect(r.status).toBe(500);
    expect(f).not.toHaveBeenCalled();
  });

  it("nulls sentinels, refuses partial success and diagnoses an invalid key", async () => {
    const ok = vi.fn(async () =>
      jsonResp([["NAME", "B19013_001E", "B19013_001M", "state", "county"], ["Wayne County", "-666666666", "-555555555", "26", "163"]]),
    );
    const r = await census(get("census-acs-proxy?tables=B19013&geoFips=163"), { fetch: ok, env: { CENSUS_API_KEY: "k" } });
    expect(r.status).toBe(200);
    const body = await r.json();
    expect(body.tables.B19013.variables).toEqual({ B19013_001E: null, B19013_001M: 0 });
    expect(body.tables.B19013.notes.B19013_001E).toMatch(/Suppressed/);
    expect(JSON.stringify(body)).not.toContain("key=");

    const err = vi.spyOn(console, "error").mockImplementation(() => {});
    const partial = await census(get("census-acs-proxy?tables=B19013,B99999&geoFips=99"), { fetch: ok, env: { CENSUS_API_KEY: "k" } });
    expect(partial.status).toBe(502);

    const invalid = vi.fn(async () => new Response("<html>Invalid Key</html>", { status: 200, headers: { "content-type": "text/html" } }));
    const bad = await census(get("census-acs-proxy?tables=B17001&geoFips=1"), { fetch: invalid, env: { CENSUS_API_KEY: "k" } });
    err.mockRestore();
    expect(bad.status).toBe(502);
    expect((await bad.json()).error).toMatch(/invalid or expired/);
  });
});

describe("chna-data-proxy", () => {
  it("reports EJScreen as retired and rejects unknown sources", async () => {
    expect((await chna(get("chna-data-proxy?source=ejscreen"), { fetch: vi.fn(), env: {} })).status).toBe(503);
    expect((await chna(get("chna-data-proxy?source=toString"), { fetch: vi.fn(), env: {} })).status).toBe(400);
  });

  it("treats an ArcGIS error inside HTTP 200 as a failure", async () => {
    const err = vi.spyOn(console, "error").mockImplementation(() => {});
    const f = vi.fn(async () => jsonResp({ error: { code: 400, message: "bad" } }));
    const r = await chna(get("chna-data-proxy?source=cso"), { fetch: f, env: {} });
    err.mockRestore();
    expect(r.status).toBe(502);
  });

  it("nulls Census sentinels with reasons", () => {
    const { rows, notes } = nullCensusSentinels([
      ["NAME", "B08201_001E", "B08201_001M"],
      ["T1", "-999999999", "-555555555"],
    ]);
    expect(rows[1]).toEqual(["T1", null, "0"]);
    expect(notes["0:B08201_001E"]).toMatch(/too small/);
  });
});

describe("dual-eligible-exposure", () => {
  it("allocates the statewide range by ACS share", () => {
    const r = allocate([
      ["NAME", "a", "b", "state", "county"],
      ["Wayne County, Michigan", "60", "40", "26", "163"],
      ["Alger County, Michigan", "0", "100", "26", "003"],
    ]);
    expect(r.ok).toBe(true);
    expect(r.data[0]).toMatchObject({ county: "Wayne", slug: "wayne", fips: "26163", allocatedLow: 167500, allocatedHigh: 202500 });
  });

  it("refuses suppressed values instead of distorting shares", () => {
    const r = allocate([
      ["NAME", "a", "b", "state", "county"],
      ["Wayne County, Michigan", "-666666666", "40", "26", "163"],
    ]);
    expect(r.ok).toBe(false);
  });

  it("returns 502 on non-JSON upstream", async () => {
    const f = vi.fn(async () => new Response("<html>", { status: 200, headers: { "content-type": "text/html" } }));
    expect((await dual(get("dual-eligible-exposure"), { fetch: f, env: { CENSUS_API_KEY: "k" } })).status).toBe(502);
  });
});

describe("outage-proxy", () => {
  it("never returns simulated outages and never claims to be live", async () => {
    const r = await outage(get("outage-proxy"), { env: {} });
    expect(r.status).toBe(200);
    const body = await r.json();
    expect(body.zones).toEqual([]);
    expect(body.meta.source).not.toBe("live");
    expect(body.meta.source).not.toBe("demo");
  });
});
