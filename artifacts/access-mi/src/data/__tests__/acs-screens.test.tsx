/**
 * Screens that sit next to the regenerated ACS figures must agree with them.
 */
import { readFileSync } from "node:fs";
import type { ReactNode } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";

import { TooltipProvider } from "@/components/ui/tooltip";

const acs = vi.hoisted(() => ({
  byGeo: {} as Record<string, Record<string, number>>,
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
}));
vi.mock("recharts", () => {
  const Box = ({ children }: { children?: ReactNode }) => <div>{children}</div>;
  const Data = ({ data }: { data?: unknown }) =>
    data ? <pre data-testid="chart">{JSON.stringify(data)}</pre> : null;
  const Nothing = () => null;
  return {
    ResponsiveContainer: Box,
    BarChart: ({ data, children }: { data?: unknown; children?: ReactNode }) => (
      <div><Data data={data} />{children}</div>
    ),
    LineChart: Box,
    PieChart: Box,
    ScatterChart: Box,
    Scatter: Data,
    Bar: ({ dataKey }: { dataKey: string }) => <span>series:{dataKey}</span>,
    Pie: Nothing, Cell: Nothing, Line: Nothing, XAxis: Nothing, YAxis: Nothing,
    ZAxis: Nothing, Tooltip: Nothing, Legend: Nothing, CartesianGrid: Nothing,
    ReferenceLine: Nothing,
  };
});
vi.mock("@/components/layout/Layout", () => ({
  default: ({ children }: { children: ReactNode }) => <div>{children}</div>,
}));
vi.mock("@/components/layout/Breadcrumbs", () => ({ default: () => null }));
vi.mock("@/hooks/usePageMeta", () => ({ usePageMeta: () => {} }));

import DemographicBreakdown from "@/components/census/DemographicBreakdown";
import ACSIndicatorCard from "@/components/census/ACSIndicatorCard";
import EnergyBurdenMap from "@/components/dashboard/EnergyBurdenMap";
import EnergyHealthScatter from "@/components/environment/EnergyHealthScatter";
import MichiganCommunityBrief from "@/components/place/MichiganCommunityBrief";
import CityRanker from "@/components/tools/CityRanker";
import SDOHIndexBuilder from "@/components/tools/SDOHIndexBuilder";
import { METHODOLOGY_CITY_RANKER_HREF, METHODOLOGY_SDOH_HREF } from "@/config/modeledMethods";
import { ACS_COUNTY_INDICATORS, ACS_ZCTA_INDICATORS } from "@/data/acs-key-indicators.generated";
import { MICHIGAN_GEOCARE } from "@/data/geocare";
import { resolvePlace } from "@/models/Place";
import { computeCivicScore } from "@/pages/ComparePlacesPage";
import EnergyDeepDivePage from "@/pages/EnergyDeepDivePage";
import ServiceAreaPage from "@/pages/ServiceAreaPage";

const ui = (el: ReactNode, path = "/") =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <TooltipProvider>{el}</TooltipProvider>
    </MemoryRouter>,
  );
const text = () => document.body.textContent ?? "";
const charts = () => screen.getAllByTestId("chart").map((n) => JSON.parse(n.textContent!));

afterEach(() => {
  acs.byGeo = {};
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

// Wayne, B15003: bachelor's 167 + master's 80 + professional 17 + doctorate 12 per 1000.
const ED = { B15003_001E: 1000, B15003_022E: 167, B15003_023E: 80, B15003_024E: 17, B15003_025E: 12 };
const wayne = () => resolvePlace({ type: "county", slug: "wayne" })!;

describe("bachelor's degree or higher", () => {
  it("counts master's through doctorate in the demographic card", () => {
    acs.byGeo = { county: ED };
    ui(<DemographicBreakdown place={wayne()} />);
    expect(screen.getByText("Bachelor's Degree+").previousElementSibling!.textContent).toBe("27.6%");
  });

  it("counts them in the Civic Insight Score too", () => {
    const score = (extra: Record<string, number>) =>
      computeCivicScore({
        tables: {
          B19013: { name: "", variables: { B19013_001E: 60000 } },
          B17001: { name: "", variables: { B17001_001E: 100, B17001_002E: 20 } },
          B23025: { name: "", variables: { B23025_003E: 100, B23025_005E: 5 } },
          B15003: { name: "", variables: { B15003_001E: 1000, B15003_022E: 100, ...extra } },
        },
      } as never);
    expect(score({ B15003_023E: 200, B15003_024E: 20, B15003_025E: 30 })).toBeGreaterThan(
      score({ B15003_023E: 0, B15003_024E: 0, B15003_025E: 0 })!,
    );
  });
});

describe("FQHC counts against ZCTA population", () => {
  it("never shows a count larger than the ZCTA's population", () => {
    for (const [zcta, g] of Object.entries(MICHIGAN_GEOCARE)) {
      const population = ACS_ZCTA_INDICATORS[zcta].population!;
      for (const n of [g.low_income_population, g.hcp_patients, g.unserved_low_income]) {
        if (n !== null) expect(n, zcta).toBeLessThanOrEqual(population);
      }
    }
    expect(MICHIGAN_GEOCARE["48502"]).toMatchObject({
      low_income_population: null,
      hcp_patients: null,
      hcp_penetration_rate: null,
      unserved_low_income: null,
    });
  });

  it("says not available for ZIP 48502 in the service area builder", () => {
    ui(<ServiceAreaPage />, "/service-area?zips=48502");
    expect(screen.getByText("FQHC Unserved Low-Income").previousElementSibling!.textContent).toBe(
      "Not available",
    );
    expect(text()).not.toContain("6,922");
  });
});

describe("energy pages", () => {
  it("plots ACS incomes and drops the all-household burden derived from typed ones", () => {
    ui(<EnergyDeepDivePage />);
    const scatter = charts().find((c) => "income" in c[0])!;
    expect(scatter.find((r: { county: string }) => r.county === "Wayne").income).toBe(
      ACS_COUNTY_INDICATORS.Wayne.medianIncome,
    );
    expect(text()).not.toContain("series:All Households");
  });

  it("exports ACS incomes and no burden percentage from the burden map", async () => {
    let csv: Blob | undefined;
    vi.stubGlobal("URL", { createObjectURL: (b: Blob) => ((csv = b), "blob:x"), revokeObjectURL: () => {} });
    vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});
    ui(<EnergyBurdenMap />);
    screen.getByRole("button", { name: /csv|export|download/i }).click();
    const lines = await new Promise<string[]>((done) => {
      const r = new FileReader();
      r.onload = () => done(String(r.result).split("\n"));
      r.readAsText(csv!);
    });
    const header = lines[0].split(",");
    const row = lines.find((l) => l.startsWith("Wayne,"))!.split(",");
    expect(row[header.findIndex((h) => /income/i.test(h) && !/burden/i.test(h))]).toBe("60539");
    expect(header.some((h) => /burden/i.test(h))).toBe(false);
    expect(text()).toContain("Energy burden: not available");
  });
});

describe("county populations labeled Census ACS", () => {
  it("reads them from the regenerated data in the energy and health scatter", () => {
    ui(<EnergyHealthScatter />);
    for (const row of charts()[0]) {
      expect(row.pop, row.county).toBe(ACS_COUNTY_INDICATORS[row.county].population);
    }
  });
});

describe("City Ranker copy", () => {
  it("states how many cities are scored and shown", () => {
    ui(<CityRanker />);
    expect(text()).toContain("39 Michigan cities; top 25 shown");
  });
});

describe("county brief comparison words", () => {
  it("says Wayne's median income is lower than the state average", () => {
    ui(<MichiganCommunityBrief place={wayne()} />);
    expect(text()).not.toContain("median household income is higher than state average");
    expect(text()).toContain("median household income is lower than state average");
  });
});

describe("ACS indicator card verdicts", () => {
  const card = (unit: "percent" | "count") => (
    <ACSIndicatorCard
      countyName="Oakland"
      tableId="B25003"
      variableCode="B25003_002E"
      denominatorCode={unit === "percent" ? "B25003_001E" : undefined}
      label="Owner-Occupied"
      unit={unit}
    />
  );
  const geos = {
    county: { B25003_001E: 100, B25003_002E: 80 },
    state: { B25003_001E: 4000, B25003_002E: 2800 },
  };

  it("compares a county percent with the state percent", () => {
    acs.byGeo = geos;
    ui(card("percent"));
    expect(text()).toContain("Better than MI");
  });

  it("gives no verdict for a county count against a state count", () => {
    acs.byGeo = geos;
    ui(card("count"));
    expect(text()).not.toMatch(/than MI|State avg|state/);
  });
});

describe("SDOH index inputs", () => {
  it("does not rank a county on an invented primary care ratio", () => {
    ui(<SDOHIndexBuilder />);
    expect(text()).toContain("Keweenaw: not ranked, no primary care ratio");
    expect(screen.queryByRole("button", { name: /Keweenaw/ })).toBeNull();
  });
});

describe("why-modeled method links", () => {
  it("points at methodology entries that state each formula", () => {
    const page = readFileSync("src/pages/MethodologyPage.tsx", "utf8");
    for (const href of [METHODOLOGY_CITY_RANKER_HREF, METHODOLOGY_SDOH_HREF]) {
      expect(page).toContain(`id="${href.split("#")[1]}"`);
    }
  });
});

describe("typed ACS year labels", () => {
  it("reads the place page and download labels from the data", () => {
    for (const file of ["src/pages/PlacePage.tsx", "src/components/place/DownloadLocalInsights.tsx"]) {
      const source = readFileSync(file, "utf8");
      expect(source, file).not.toContain('vintage="2022"');
    }
    const download = readFileSync("src/components/place/DownloadLocalInsights.tsx", "utf8");
    expect(download).toMatch(/Census ACS 5-Year<\/td>.*\$\{ACS_KEY_VINTAGE\}<\/td>/);
  });
});
