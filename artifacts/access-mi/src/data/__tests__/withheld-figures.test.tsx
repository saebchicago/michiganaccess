import { createContext, useContext, type ReactNode } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { TooltipProvider } from "@/components/ui/tooltip";
import CountyChoropleth from "@/components/dashboard/CountyChoropleth";
import { CountyProvider } from "@/contexts/CountyContext";
import CountyPage from "@/pages/CountyPage";
import { ProvenanceTag } from "@/components/shared/ProvenanceTag";
import DisasterPage from "@/pages/DisasterPage";
import EnergyDeepDivePage from "@/pages/EnergyDeepDivePage";
import HealthDataDashboardPage from "@/pages/HealthDataDashboardPage";
import SnapMichiganPage from "@/pages/SnapMichiganPage";
import { IMPACT_STORIES } from "@/data/impactStories";
import { MICHIGAN_TRENDS } from "@/data/michigan-trends";
import { COUNTY_PROFILES } from "@/data/michigan-county-profiles";
import { ACS_COUNTY_INDICATORS } from "@/data/acs-key-indicators.generated";
import fs from "node:fs";
import path from "node:path";

// Radix Select cannot be driven in jsdom: each option becomes a button.
vi.mock("@/components/ui/select", () => {
  const Pick = createContext<(v: string) => void>(() => {});
  const Box = ({ children }: { children?: ReactNode }) => <div>{children}</div>;
  return {
    Select: ({ children, onValueChange }: { children: ReactNode; onValueChange: (v: string) => void }) => (
      <Pick.Provider value={onValueChange}>{children}</Pick.Provider>
    ),
    SelectTrigger: Box,
    SelectContent: Box,
    SelectValue: () => null,
    SelectItem: ({ value, children }: { value: string; children: ReactNode }) => {
      const pick = useContext(Pick);
      return <button onClick={() => pick(value)}>option {children}</button>;
    },
  };
});
vi.mock("@/components/layout/Layout", () => ({
  default: ({ children }: { children: ReactNode }) => <div>{children}</div>,
}));
vi.mock("@/components/layout/Breadcrumbs", () => ({ default: () => null }));
vi.mock("@/hooks/usePageMeta", () => ({ usePageMeta: () => {} }));
// The county page shows skeletons until these answer.
const answered = { data: [], isLoading: false, isError: false };
vi.mock("@/hooks/useFacilities", async (orig) => ({
  ...(await orig<typeof import("@/hooks/useFacilities")>()),
  useFacilities: () => answered,
}));
vi.mock("@/hooks/useCommunityResources", async (orig) => ({
  ...(await orig<typeof import("@/hooks/useCommunityResources")>()),
  useCommunityResources: () => answered,
}));
vi.mock("@/hooks/useCommunityEvents", async (orig) => ({
  ...(await orig<typeof import("@/hooks/useCommunityEvents")>()),
  useCommunityEvents: () => answered,
}));

const ui = (node: React.ReactNode, route = "/", at = "*") =>
  render(
      <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
        <TooltipProvider>
          <MemoryRouter initialEntries={[route]}>
            <Routes>
              <Route path={at} element={node} />
            </Routes>
          </MemoryRouter>
        </TooltipProvider>
      </QueryClientProvider>
  );

const text = () => document.body.textContent ?? "";
const source = (file: string) => fs.readFileSync(path.resolve(__dirname, "../..", file), "utf8");

vi.stubGlobal("fetch", vi.fn(() => Promise.reject(new Error("offline"))));
afterEach(cleanup);

describe("county population", () => {
  it("shows one PEP Vintage 2024 figure in the county header and card", async () => {
    ui(
      <CountyProvider>
        <CountyPage />
      </CountyProvider>,
      "/county/wayne",
      "/county/:slug",
    );
    const wayne = COUNTY_PROFILES.Wayne.population.toLocaleString();
    expect((await screen.findAllByText(new RegExp(`Population ${wayne} \\(Census PEP Vintage 2024\\)`))).length).toBe(1);
    expect(screen.getByText("Population, PEP 2024").parentElement!.textContent).toContain(wayne);
    expect(text()).not.toContain(ACS_COUNTY_INDICATORS.Wayne.population!.toLocaleString());
  });

  it("SNAP county shares use the ACS file, not a typed table", () => {
    const code = source("pages/SnapMichiganPage.tsx");
    expect(code).not.toContain("COUNTY_POP");
    expect(code).not.toContain("2018-2022");
    expect(code).toContain("ACS_COUNTY_INDICATORS[county]?.population");
    ui(<SnapMichiganPage />);
    expect(text()).not.toContain("2018-2022");
  });
});

describe("figures with no confirmed source", () => {
  it("the Screening Gap story states no referral or connection rate", () => {
    const story = IMPACT_STORIES.find((s) => s.id === "screening-gap")!;
    const words = JSON.stringify(story);
    expect(words).not.toMatch(/\b11%|<4%|below 4%|1M\+|1 million|tens of thousands/);
    expect(words).toContain("Not available");
  });

  it("energy program cards withhold amounts no agency page states", () => {
    ui(<EnergyDeepDivePage />);
    expect(text()).not.toMatch(/\$183\.3M|\$96\.6M|\$34K/);
    expect(screen.getAllByText("Amount not available: no confirmed source")).toHaveLength(2);
    expect(screen.getByText("$211M federal funding")).toBeTruthy();
  });

  it("the uninsured trend holds only Census ACS 1-year values", () => {
    expect(MICHIGAN_TRENDS.uninsuredRate.data).toEqual([
      { year: 2021, value: 5.0 },
      { year: 2022, value: 4.5 },
      { year: 2023, value: 4.5 },
      { year: 2024, value: 5.1 },
    ]);
    expect(MICHIGAN_TRENDS.uninsuredRate.source).toBe("Census ACS 1-year, table B27010");
  });
});

describe("FEMA county lookup", () => {
  it("says statewide declarations are not included", () => {
    ui(<DisasterPage />);
    expect(screen.getByText(/statewide declarations are not included/)).toBeTruthy();
  });
});

describe("county heatmap scale", () => {
  it("spreads counties across all five colors despite the Lake County outlier", () => {
    ui(<CountyChoropleth />);
    const colors = new Map<string, number>();
    for (const cell of screen.getAllByRole("gridcell")) {
      const color = (cell as HTMLElement).style.backgroundColor;
      colors.set(color, (colors.get(color) ?? 0) + 1);
    }
    expect(colors.size).toBe(5);
    const key = screen.getByRole("list", { name: "Color key" });
    expect(within(key).getAllByRole("listitem")).toHaveLength(5);
    expect(screen.getByText(/not an equal step in value/)).toBeTruthy();
  });

  it("keeps the extreme value in the key, not clipped", () => {
    ui(<CountyChoropleth />);
    fireEvent.click(screen.getByRole("button", { name: "option Primary Care Ratio" }));
    const key = screen.getByRole("list", { name: "Color key" });
    expect(key.textContent).toContain("12,308:1");
    expect(within(key).getAllByRole("listitem")).toHaveLength(5);
  });
});

describe("health data page", () => {
  it("withholds typed cards and SEDS charts and labels the obesity figure modeled", () => {
    ui(<HealthDataDashboardPage />);
    expect(text()).not.toContain("EIA SEDS");
    expect(screen.getAllByText(/Not available: no confirmed source/).length).toBeGreaterThanOrEqual(3);
    expect(screen.getAllByText("MODELED").length).toBeGreaterThan(0);
  });
});

describe("county energy burden overlay", () => {
  it("is gone from the map code", () => {
    expect(fs.existsSync(path.resolve(__dirname, "../../components/map/EnergyBurdenChoropleth.tsx"))).toBe(false);
    expect(source("components/map/HealthMap.tsx")).not.toContain("EnergyBurden");
    expect(source("components/map/SectorOverlayControls.tsx")).toContain("Energy burden overlay: not available.");
  });
});

describe("modeled chips", () => {
  it("open on focus with a reason and a method link when the caller gives none", async () => {
    ui(<ProvenanceTag label="MODELED" />);
    fireEvent.focus(screen.getByRole("button"));
    expect(await screen.findByRole("link", { name: /How this is calculated/ })).toHaveProperty(
      "href",
      expect.stringContaining("/methodology#modeled-figures"),
    );
  });
});

describe("Environment energy history", () => {
  it("draws no typed EIA SEDS series", () => {
    const code = source("pages/EnvironmentPage.tsx");
    expect(code).not.toMatch(/eiaSEDS|EIA SEDS|risen 174%/);
    expect(code).toContain("Not available: no confirmed source");
  });
});
