// A failed or hung request must never read as "nothing to report" or as a
// normal reading.
import type { ReactElement, ReactNode } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { TooltipProvider } from "@/components/ui/tooltip";

vi.mock("@/components/layout/Layout", () => ({
  default: ({ children }: { children: ReactNode }) => <div>{children}</div>,
}));
vi.mock("@/components/layout/Breadcrumbs", () => ({ default: () => null }));
vi.mock("@/hooks/usePageMeta", () => ({ usePageMeta: () => {} }));
// Radix Select cannot be driven in jsdom.
vi.mock("@/components/ui/select", () => ({
  Select: ({
    children,
    onValueChange,
  }: {
    children: ReactNode;
    onValueChange: (v: string) => void;
  }) => (
    <select
      data-testid="select"
      onChange={(e) => onValueChange(e.target.value)}
    >
      <option value="">-</option>
      {children}
    </select>
  ),
  SelectTrigger: () => null,
  SelectValue: () => null,
  SelectContent: ({ children }: { children: ReactNode }) => <>{children}</>,
  SelectItem: ({ children, value }: { children: ReactNode; value: string }) => (
    <option value={value}>{children}</option>
  ),
}));

import FDARecallFeed from "@/components/alerts/FDARecallFeed";
import DrugRecallAlerts from "@/components/health/DrugRecallAlerts";
import AirQualityChecker from "@/components/environment/AirQualityChecker";
import WaterMonitorWidget from "@/components/environment/WaterMonitorWidget";
import MichiganForecast from "@/components/environment/MichiganForecast";
import DisasterPage from "@/pages/DisasterPage";
import WaterSafetyPage from "@/pages/WaterSafetyPage";
import EnergyBurdenPage from "@/pages/EnergyBurdenPage";

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });

/** A request that ends only when its abort signal fires. */
function stubHungFetch() {
  const deadline = new AbortController();
  vi.spyOn(AbortSignal, "timeout").mockReturnValue(deadline.signal);
  vi.stubGlobal(
    "fetch",
    (_url: string, init?: RequestInit) =>
      new Promise((_, reject) => {
        const fail = () => reject(new Error("aborted"));
        if (init?.signal?.aborted) fail();
        else init?.signal?.addEventListener("abort", fail);
      }),
  );
  return deadline;
}

const show = (ui: ReactElement) =>
  render(
    <QueryClientProvider
      client={
        new QueryClient({ defaultOptions: { queries: { retryDelay: 0 } } })
      }
    >
      <TooltipProvider>
        <MemoryRouter>{ui}</MemoryRouter>
      </TooltipProvider>
    </QueryClientProvider>,
  );

const pick = (county: string) => {
  const select = screen
    .getAllByTestId("select")
    .find((s) => s.querySelector(`option[value="${county}"]`))!;
  fireEvent.change(select, { target: { value: county } });
};

const recall = {
  recall_number: "F-1",
  product_description: "Test cookies",
  reason_for_recall: "Undeclared milk",
  classification: "Class I",
  recalling_firm: "Test Bakery",
  report_date: "20261201",
};

const gauge = {
  value: {
    timeSeries: [
      {
        sourceInfo: { siteCode: [{ value: "1" }], siteName: "Test River" },
        variable: { variableCode: [{ value: "00060" }] },
        values: [
          { value: [{ value: "123", dateTime: "2026-12-01T12:00:00Z" }] },
        ],
      },
    ],
  },
};

const reading = {
  DateObserved: "2026-12-01",
  HourObserved: 9,
  LocalTimeZone: "EST",
  ReportingArea: "Testville",
  StateCode: "MI",
  Latitude: 0,
  Longitude: 0,
  ParameterName: "PM2.5",
  AQI: 61,
  Category: { Number: 2, Name: "Moderate" },
};

interface Feed {
  name: string;
  ui: () => ReactElement;
  act?: () => void;
  unavailable: RegExp;
  /** Text that must never appear when the request failed. */
  falseClaim: RegExp;
  empty: (url: string) => Response;
  emptyText: RegExp;
  items: () => Response;
  itemText: RegExp;
}

// openFDA has no 200 empty search answer: none is a 404 NOT_FOUND, and the
// card checks the fields still answer before saying so.
const emptyOpenFDA = (url: string) =>
  url.includes("count=status.exact")
    ? json({ results: [{ term: "Terminated", count: 1382 }] })
    : json({ error: { code: "NOT_FOUND" } }, 404);

const feeds: Feed[] = [
  {
    name: "FDA food recalls",
    ui: () => <FDARecallFeed />,
    unavailable: /Recalls not available right now/,
    falseClaim: /No ongoing food recalls/,
    empty: emptyOpenFDA,
    emptyText: /No ongoing food recalls naming Michigan/,
    items: () => json({ results: [recall] }),
    itemText: /Test cookies/,
  },
  {
    name: "FDA drug recalls",
    ui: () => <DrugRecallAlerts />,
    unavailable: /Drug recalls not available right now/,
    falseClaim: /No ongoing Class I drug recalls/,
    empty: emptyOpenFDA,
    emptyText: /No ongoing Class I drug recalls in openFDA right now/,
    items: () => json({ results: [recall] }),
    itemText: /Test cookies/,
  },
  {
    name: "AirNow ZIP reading",
    ui: () => <AirQualityChecker />,
    unavailable: /Air quality readings not available right now/,
    falseClaim: /Good|Detroit-Ann Arbor/,
    empty: () => json([]),
    emptyText: /no current reading for ZIP 48201/,
    items: () => json([reading]),
    itemText: /Testville/,
  },
  {
    name: "USGS stream gauges",
    ui: () => <WaterMonitorWidget />,
    unavailable: /Stream readings not available right now/,
    falseClaim: /Normal|Huron River/,
    empty: () => json({ value: { timeSeries: [] } }),
    emptyText: /no current Michigan stream readings/,
    items: () => json(gauge),
    itemText: /Test River/,
  },
  {
    name: "FEMA county declarations",
    ui: () => <DisasterPage />,
    act: () => pick("Wayne"),
    unavailable: /Disaster declarations not available right now/,
    falseClaim: /No disaster declarations found/,
    empty: () => json({ DisasterDeclarationsSummaries: [] }),
    emptyText: /No disaster declarations found for Wayne County/,
    items: () =>
      json({
        DisasterDeclarationsSummaries: [
          {
            disasterNumber: 1,
            declarationDate: "2021-07-15",
            declarationTitle: "Test flood",
          },
        ],
      }),
    itemText: /1 declaration\(s\) for Wayne County/,
  },
  {
    name: "EPA drinking water violations",
    ui: () => <WaterSafetyPage />,
    act: () => {
      pick("Saginaw");
      fireEvent.click(screen.getByRole("button", { name: "Check" }));
    },
    unavailable: /violation records not available right now/,
    falseClaim:
      /No Active Issues Found|No active EPA drinking water violations/,
    empty: () => json([]),
    emptyText: /No Active Issues Found/,
    items: () =>
      json([
        { PWSID: "MI1", PWS_NAME: "Test system", IS_HEALTH_BASED_IND: "N" },
      ]),
    itemText: /1 drinking water system\(s\) with violation/,
  },
];

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe.each(feeds)("$name", (feed) => {
  const run = () => {
    const view = show(feed.ui());
    feed.act?.();
    return view;
  };
  const expectUnavailable = async (container: HTMLElement) => {
    await screen.findByText(feed.unavailable, undefined, { timeout: 3000 });
    expect(container.textContent).not.toMatch(feed.falseClaim);
  };

  it("hung request", async () => {
    const deadline = stubHungFetch();
    const { container } = run();
    deadline.abort();
    await expectUnavailable(container);
    expect(AbortSignal.timeout).toHaveBeenCalledWith(10_000);
  });

  it("HTTP error", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => json({}, 503)),
    );
    await expectUnavailable(run().container);
  });

  it("success with nothing", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string) => feed.empty(url)),
    );
    const { container } = run();
    await waitFor(() => expect(container.textContent).toMatch(feed.emptyText));
  });

  it("success with items", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => feed.items()),
    );
    const { container } = run();
    await waitFor(() => expect(container.textContent).toMatch(feed.itemText));
  });
});

it("asks openFDA for the state by postal code, which is what the field holds", async () => {
  const fetch = vi.fn(async () => json({ results: [] }));
  vi.stubGlobal("fetch", fetch);
  show(<FDARecallFeed />);
  await waitFor(() => expect(fetch).toHaveBeenCalled());
  expect(String(fetch.mock.calls[0])).toContain('state:"MI"');
});

describe("NWS forecast", () => {
  const forecast = (periods: unknown[]) =>
    vi.fn(async (url: string) =>
      url.includes("/points/")
        ? json({ properties: { forecast: "https://example.test/forecast" } })
        : json({ properties: { periods } }),
    );
  const expectUnavailable = async (container: HTMLElement) => {
    await screen.findByText(/Forecast not available right now/);
    expect(container.textContent).not.toMatch(/Partly Cloudy|45°/);
  };

  it("hung request", async () => {
    const deadline = stubHungFetch();
    const { container } = show(<MichiganForecast />);
    deadline.abort();
    await expectUnavailable(container);
    expect(AbortSignal.timeout).toHaveBeenCalledWith(10_000);
  });

  it("HTTP error", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => json({}, 503)),
    );
    await expectUnavailable(show(<MichiganForecast />).container);
  });

  it("success with no periods is not a forecast", async () => {
    vi.stubGlobal("fetch", forecast([]));
    await expectUnavailable(show(<MichiganForecast />).container);
  });

  it("success with periods", async () => {
    vi.stubGlobal(
      "fetch",
      forecast([{ name: "Today", temperature: 21, shortForecast: "Snow" }]),
    );
    show(<MichiganForecast />);
    expect(await screen.findByText("Snow")).toBeInTheDocument();
  });
});

describe("/energy-burden", () => {
  it("prints no county burden, cost or summary count", () => {
    const { container } = show(<EnergyBurdenPage />);
    const text = container.textContent ?? "";
    expect(text).toContain(
      "Not available: county energy burden has no confirmed source.",
    );
    expect(text).not.toMatch(
      /Severe Burden|High Burden|Avg Burden|DOE Threshold|ACEEE/,
    );
    expect(text).not.toMatch(/\d(\.\d)?%|\$2,890|\$1,780/);
    expect(container.querySelector("table")).toBeNull();
    // The sourced layer stays.
    expect(text).toContain("table B19013");
    expect(screen.getByRole("heading", { level: 1 })).toBeInTheDocument();
  });
});
