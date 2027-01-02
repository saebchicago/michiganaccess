/**
 * Ratios read as written, verdicts only where direction is clear, and nothing
 * shown for figures with no confirmed source.
 */
import { readFileSync } from "node:fs";
import { createContext, useContext, type ReactNode } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";

import { TooltipProvider } from "@/components/ui/tooltip";

const acs = vi.hoisted(() => ({
  byGeo: {} as Record<string, Record<string, number>>,
  moe: {} as Record<string, number>,
}));

vi.mock("@/hooks/useCensusACS", async (orig) => ({
  ...(await orig<typeof import("@/hooks/useCensusACS")>()),
  useCensusACS: ({ geoType, tables }: { geoType: string; tables: string[] }) => ({
    data: {
      tables: Object.fromEntries(
        tables.map((t) => [t, { name: t, variables: acs.byGeo[geoType] ?? {} }]),
      ),
    },
    isLoading: false,
    error: null,
  }),
  getCensusMOE: (_d: unknown, _t: string, code: string) => acs.moe[code] ?? null,
}));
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

import ACSIndicatorCard from "@/components/census/ACSIndicatorCard";
import CountyChoropleth from "@/components/dashboard/CountyChoropleth";
import EnergyBurdenMap from "@/components/dashboard/EnergyBurdenMap";
import { ZipDataGrainBanner } from "@/components/shared/ZipDataGrainBanner";
import CountyLeaderboard from "@/components/tools/CountyLeaderboard";
import SDOHIndexBuilder from "@/components/tools/SDOHIndexBuilder";
import { ACS_ZCTA_INDICATORS } from "@/data/acs-key-indicators.generated";
import { MICHIGAN_GEOCARE } from "@/data/geocare";
import { getCountyIntelligenceRecord } from "@/data/michigan-counties-intelligence";
import { COUNTY_PROFILES } from "@/data/michigan-county-profiles";
import { parseProviderRatio } from "@/lib/parseRatio";
import { buildFullIndicators, resolvePlace } from "@/models/Place";
import EnergyDeepDivePage from "@/pages/EnergyDeepDivePage";

const ui = (el: ReactNode) =>
  render(
    <MemoryRouter>
      <TooltipProvider>{el}</TooltipProvider>
    </MemoryRouter>,
  );
const text = () => document.body.textContent ?? "";

afterEach(() => {
  acs.byGeo = {};
  acs.moe = {};
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe("provider ratios", () => {
  it("reads the number before the colon", () => {
    expect(parseProviderRatio("1,426:1")).toBe(1426);
    expect(parseProviderRatio("563:1")).toBe(563);
    expect(parseProviderRatio("12,308:1")).toBe(12308);
    for (const bad of ["", "-", "Varies", "N/A", "~900:1", "0:1", undefined]) {
      expect(parseProviderRatio(bad), String(bad)).toBeNull();
    }
  });

  it("parses every county's stored ratio below 20,000", () => {
    for (const [county, p] of Object.entries(COUNTY_PROFILES)) {
      const raw = p.healthHighlights[1]?.value;
      if (!raw?.includes(":")) continue;
      expect(parseProviderRatio(raw), county).toBe(Number(raw.split(":")[0].replace(/,/g, "")));
    }
  });

  it("leaves no screen stripping every non-digit from a ratio", () => {
    for (const file of [
      "components/tools/SDOHIndexBuilder.tsx",
      "components/tools/CountyLeaderboard.tsx",
      "components/dashboard/CountyChoropleth.tsx",
      "data/michigan-counties-intelligence.ts",
    ]) {
      expect(readFileSync(`src/${file}`, "utf8"), file).toContain("parseProviderRatio(");
    }
  });

  it("scores Wayne's healthcare access by the stated formula", () => {
    const [u, ratio] = COUNTY_PROFILES.Wayne.healthHighlights;
    const expected = (parseFloat(u.value) / 12) * 50 + (parseProviderRatio(ratio.value)! / 8000) * 50;
    ui(<SDOHIndexBuilder />);
    fireEvent.click(screen.getByRole("button", { name: /Wayne/ }));
    const label = screen.getAllByText("Healthcare Access").at(-1)!;
    expect(label.parentElement!.lastElementChild!.textContent).toBe(expected.toFixed(0));
  });

  it("shows Washtenaw as 563:1 on the leaderboard", () => {
    ui(<CountyLeaderboard />);
    fireEvent.click(screen.getByRole("button", { name: /option PCP Access/ }));
    expect(text()).toContain("563:1");
    expect(text()).not.toContain("5,631:1");
  });

  it("shows Lake as 12,308:1 on the heatmap", () => {
    ui(<CountyChoropleth />);
    fireEvent.click(screen.getByRole("button", { name: /option .*(PCP|Primary)/i }));
    expect(text()).toContain("12,308");
    expect(text()).not.toContain("123,081");
  });

  it("carries the same ratio into the county intelligence record", () => {
    expect(getCountyIntelligenceRecord("Washtenaw")!.domainMetrics.health.primary_care_access).toBe(563);
  });
});

describe("energy figures with no confirmed county source", () => {
  it("shows ACS income and no bill, split or outage figure on the map", async () => {
    let csv: Blob | undefined;
    vi.stubGlobal("URL", { createObjectURL: (b: Blob) => ((csv = b), "blob:x"), revokeObjectURL: () => {} });
    vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});
    ui(<EnergyBurdenMap />);
    for (const gone of [/\$\d+\/mo/, /option (Avg|Electric|Gas|Outage)/, /ACEEE|EIA|DTE/, /60% on heating/, /25% above/]) {
      expect(text()).not.toMatch(gone);
    }
    expect(text()).toContain("$61k");
    expect(text()).toContain("No confirmed county-level source");
    fireEvent.click(screen.getByRole("button", { name: /csv/i }));
    const body = await new Promise<string>((done) => {
      const r = new FileReader();
      r.onload = () => done(String(r.result));
      r.readAsText(csv!);
    });
    expect(body.split("\n")[0]).toBe("County,Median Household Income ($ ACS 2020-2024),Type");
    expect(body).toContain("Wayne,60539,urban");
  });

  it("withholds the burden figures on the energy page", () => {
    ui(<EnergyDeepDivePage />);
    expect(text()).toContain("Not available: no confirmed county-level source");
    expect(text()).not.toMatch(/12%|3x|250,000|ACEEE/);
    expect(readFileSync("src/config/routeMeta.ts", "utf8")).not.toContain("up to 12%");
  });

  it.each(["wayne", "oakland", "lake"])("gives no energy burden for %s", (slug) => {
    const burden = buildFullIndicators(resolvePlace({ type: "county", slug })!).find(
      (i) => i.id === "energy-burden",
    )!;
    expect(burden).toMatchObject({ value: "Not available", numericValue: 0, stateAvg: 0, withheld: true });
    expect(burden.implication).not.toMatch(/state average|\d%/);
  });
});

describe("ACS card verdicts on the place page", () => {
  const page = readFileSync("src/pages/PlacePage.tsx", "utf8");
  const cards = [...page.matchAll(/<ACSIndicatorCard [^\n]*\/>/g)].map(([tag]) => [
    tag.match(/label="([^"]+)"/)![1],
    tag.match(/direction="([^"]+)"/)?.[1] ?? "none",
  ]);

  it("judges only income, poverty and unemployment", () => {
    expect(Object.fromEntries(cards)).toEqual({
      "Median Household Income": "higher-is-better",
      "Below Poverty Level": "lower-is-better",
      Unemployed: "lower-is-better",
      "In Labor Force": "none",
      "Median Gross Rent": "none",
      "Total Housing Units": "none",
      "Owner-Occupied": "none",
      "Renter-Occupied": "none",
      "Bachelor's Degree": "none",
      "Master's Degree": "none",
      "High School Diploma": "none",
    });
  });

  it("shows no verdict when no direction is given", () => {
    acs.byGeo = {
      county: { B25003_001E: 100, B25003_003E: 36 },
      state: { B25003_001E: 100, B25003_003E: 27 },
    };
    ui(
      <ACSIndicatorCard countyName="Wayne" tableId="B25003" variableCode="B25003_003E" denominatorCode="B25003_001E" label="Renter-Occupied" unit="percent" />,
    );
    expect(text()).toContain("36.0%");
    expect(text()).not.toMatch(/than MI|State avg/);
  });

  it.each([
    ["percent", false],
    ["dollars", true],
  ] as const)("shows a margin of error in %s units only when it matches", (unit, shown) => {
    acs.byGeo = { county: { B17001_001E: 1000, B17001_002E: 167 } };
    acs.moe = { B17001_002E: 31 };
    ui(
      <ACSIndicatorCard countyName="Wayne" tableId="B17001" variableCode="B17001_002E" denominatorCode="B17001_001E" label="Below Poverty Level" unit={unit} />,
    );
    expect(text().includes("±31")).toBe(shown);
  });
});

describe("ZIP grain notice", () => {
  it("does not say ZIP income is a county average", () => {
    ui(<ZipDataGrainBanner zipCode="48201" countyName="Wayne" />);
    expect(text()).toContain("median household income are reported at the ZCTA level");
    expect(text()).not.toMatch(/income, poverty/);
  });
});

describe("FQHC counts against residents under 200% of poverty", () => {
  it("withholds every row that claims more than the Census counts", () => {
    const withheld: string[] = [];
    for (const [zcta, g] of Object.entries(MICHIGAN_GEOCARE)) {
      const ceiling = ACS_ZCTA_INDICATORS[zcta].under200Poverty!;
      if (g.low_income_population === null) {
        withheld.push(zcta);
        expect([g.hcp_patients, g.hcp_penetration_rate, g.unserved_low_income]).toEqual([null, null, null]);
        expect(g.withheld_reason).toContain("under 200% of poverty");
      } else {
        expect(g.low_income_population, zcta).toBeLessThanOrEqual(ceiling);
      }
    }
    expect(withheld.sort()).toEqual(["48075", "48084", "48154", "48502", "49001", "49853"]);
  });
});
