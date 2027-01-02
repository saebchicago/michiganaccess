import type { ReactNode } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { render, renderHook, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

vi.mock("@/components/layout/Layout", () => ({
  default: ({ children }: { children: ReactNode }) => <div>{children}</div>,
}));
vi.mock("@/components/layout/Breadcrumbs", () => ({ default: () => null }));
vi.mock("@/hooks/usePageMeta", () => ({ usePageMeta: () => {} }));
vi.mock("@/hooks/useCensusDemographics", () => ({
  useZIPDemographics: () => ({ data: null, isLoading: false }),
}));
vi.mock("@/components/community/SuggestResource", () => ({ default: () => null }));
vi.mock("@/components/community/HelpfulVote", () => ({ default: () => null }));

import WeatherAlerts from "@/components/environment/WeatherAlerts";
import DemographicBreakdown from "@/components/census/DemographicBreakdown";
import PlaceNarrative from "@/components/census/PlaceNarrative";
import { useCensusACS } from "@/hooks/useCensusACS";
import { ATLAS_LAYERS } from "@/config/atlasLayers";
import { IMPACT_STORIES } from "@/data/impactStories";
import { MICHIGAN_ENERGY_BURDEN } from "@/data/environmentalData";
import { buildStandouts, formatDelta, resolvePlace, type PlaceIndicator } from "@/models/Place";
import ZipScorecardPage from "@/pages/ZipScorecardPage";

const client = () => new QueryClient({ defaultOptions: { queries: { retryDelay: 0 } } });
const wrap = ({ children }: { children: ReactNode }) => (
  <QueryClientProvider client={client()}>
    <MemoryRouter>{children}</MemoryRouter>
  </QueryClientProvider>
);

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });

/** A request that ends only when its abort signal fires. */
function stubHungFetch() {
  const deadline = new AbortController();
  vi.spyOn(AbortSignal, "timeout").mockReturnValue(deadline.signal);
  vi.stubGlobal("fetch", (_url: string, init?: RequestInit) =>
    new Promise((_, reject) => {
      const fail = () => reject(new Error("aborted"));
      if (init?.signal?.aborted) fail();
      else init?.signal?.addEventListener("abort", fail);
    }),
  );
  return deadline;
}

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe("NWS alerts never read as all-clear on failure", () => {
  const ALL_CLEAR = /No active NWS alerts/;

  async function expectUnavailable() {
    expect(await screen.findByText("Alerts not available right now")).toBeInTheDocument();
    expect(screen.queryByText(ALL_CLEAR)).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: "weather.gov" })).toHaveAttribute("href", "https://www.weather.gov/dtx/");
  }

  it("hung request", async () => {
    const deadline = stubHungFetch();
    render(<WeatherAlerts />, { wrapper: wrap });
    deadline.abort();
    await expectUnavailable();
    expect(AbortSignal.timeout).toHaveBeenCalledWith(10_000);
  });

  it("HTTP error", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => json({}, 503)));
    render(<WeatherAlerts />, { wrapper: wrap });
    await expectUnavailable();
  });

  it("success with zero alerts", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => json({ features: [] })));
    render(<WeatherAlerts />, { wrapper: wrap });
    expect(await screen.findByText(ALL_CLEAR)).toBeInTheDocument();
  });

  it("success with alerts", async () => {
    vi.stubGlobal("fetch", vi.fn(async () =>
      json({ features: [{ id: "a", properties: { event: "Winter Storm Warning", severity: "Severe" } }] })));
    render(<WeatherAlerts />, { wrapper: wrap });
    expect(await screen.findByText("1 Active Weather Alert for Michigan")).toBeInTheDocument();
    expect(screen.getByText("Winter Storm Warning")).toBeInTheDocument();
  });
});

describe("Census proxy failures", () => {
  it("a hung request ends as unavailable after 10 seconds", async () => {
    const deadline = stubHungFetch();
    const { result } = renderHook(
      () => useCensusACS({ tables: ["B19013"], geoType: "county", geoFips: "163" }),
      { wrapper: wrap },
    );
    deadline.abort();
    await waitFor(() => expect(result.current.data?.source).toBe("unavailable"));
    expect(AbortSignal.timeout).toHaveBeenCalledWith(10_000);
  });

  it("county demographics and profile say so instead of printing blanks", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => json({}, 500)));
    const place = resolvePlace({ type: "county", slug: "wayne" })!;
    const { container } = render(
      <>
        <DemographicBreakdown place={place} />
        <PlaceNarrative place={place} />
      </>,
      { wrapper: wrap },
    );
    expect(await screen.findByText(/Census data temporarily unavailable/)).toBeInTheDocument();
    expect(await screen.findByText(/Community profile not available/)).toBeInTheDocument();
    expect(container.textContent).not.toMatch(/an estimated residents|Housing Units/);
  });
});

describe("figures with no confirmed source are withheld", () => {
  it("keeps only data stories that can be sourced", () => {
    expect(IMPACT_STORIES.map((s) => s.id)).toEqual(["seven-mile-divide", "fqhc-reach", "screening-gap"]);
    expect(JSON.stringify(IMPACT_STORIES)).not.toMatch(/1:380|1:3,400|45 minutes|211 calls|1\.4x/);
  });

  it("labels the atlas energy layer unavailable", () => {
    const layer = ATLAS_LAYERS.find((l) => l.key === "energy_burden")!;
    expect(layer.source).toBe("Not available: no confirmed county-level source");
  });

  it("shows no low-income energy burden on the ZIP scorecard", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => json([])));
    const { container } = render(
      <QueryClientProvider client={client()}>
        <MemoryRouter initialEntries={["/zip/48201"]}>
          <Routes><Route path="/zip/:zipcode" element={<ZipScorecardPage />} /></Routes>
        </MemoryRouter>
      </QueryClientProvider>,
    );
    expect(await screen.findByText("Energy Burden (Low-Income)")).toBeInTheDocument();
    const wayne = MICHIGAN_ENERGY_BURDEN.find((e) => e.county === "Wayne")!;
    expect(container.textContent).not.toContain(`${wayne.lowIncomeBurdenPct}%`);
    expect(container.textContent).not.toContain("ACEEE");
  });
});

describe("differences from the state figure", () => {
  it("writes dollars with commas and ratios in words", () => {
    expect(formatDelta(24885, "$")).toBe("+$24,885");
    expect(formatDelta(-12336, "$")).toBe("-$12,336");
    expect(formatDelta(-514, ":1")).toBe("514 fewer residents per provider");
    expect(formatDelta(3.25, "%")).toBe("+3.3%");
    const ratio = { label: "Primary Care Ratio", numericValue: 726, stateAvg: 1240, unit: ":1", direction: "lower-is-better" } as PlaceIndicator;
    expect(buildStandouts([ratio])[0].delta).toBe("514 fewer residents per provider vs state avg");
  });
});
