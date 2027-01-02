// A failed or hung request must not show typed prices, read as "no results",
// or stay on "Checking" forever.
import type { ReactElement, ReactNode } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

const events = vi.hoisted(() => ({
  answer: { data: null as unknown, error: null as unknown },
}));
vi.mock("@/integrations/supabase/client", () => {
  const builder: any = new Proxy(
    {},
    {
      get: (_t, key) =>
        key === "then"
          ? (resolve: (v: unknown) => void) => resolve(events.answer)
          : () => builder,
    },
  );
  return {
    supabase: {
      from: () => builder,
      auth: {
        getSession: async () => ({ data: { session: null } }),
        onAuthStateChange: () => ({
          data: { subscription: { unsubscribe: () => {} } },
        }),
      },
    },
  };
});
vi.mock("@/components/layout/Layout", () => ({
  default: ({ children }: { children: ReactNode }) => <div>{children}</div>,
}));
vi.mock("@/components/layout/Breadcrumbs", () => ({ default: () => null }));
vi.mock("@/hooks/usePageMeta", () => ({ usePageMeta: () => {} }));
vi.mock("@/components/community/CommunityEventSubmissionForm", () => ({
  default: () => null,
}));

import EnergyPriceTracker from "@/components/environment/EnergyPriceTracker";
import LiveTrialSearch from "@/components/health/LiveTrialSearch";
import ConsumersOutageReports from "@/components/shared/ConsumersOutageReports";
import CommunityEventsPage from "@/pages/CommunityEventsPage";
import CountyPage from "@/pages/CountyPage";
import { CountyProvider } from "@/contexts/CountyContext";

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status });

function stubHungFetch() {
  const deadline = new AbortController();
  vi.spyOn(AbortSignal, "timeout").mockReturnValue(deadline.signal);
  vi.stubGlobal(
    "fetch",
    vi.fn(
      (_url: string, init?: RequestInit) =>
        new Promise((_, reject) => {
          const fail = () => reject(new Error("aborted"));
          if (init?.signal?.aborted) fail();
          else init?.signal?.addEventListener("abort", fail);
        }),
    ),
  );
  return deadline;
}

const show = (ui: ReactElement, path = "/") =>
  render(
    <QueryClientProvider
      client={
        new QueryClient({ defaultOptions: { queries: { retryDelay: 0 } } })
      }
    >
      <MemoryRouter initialEntries={[path]}>
        <CountyProvider>{ui}</CountyProvider>
      </MemoryRouter>
    </QueryClientProvider>,
  );

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  events.answer = { data: null, error: null };
});

const prices = (...rows: [string, string][]) => ({
  response: { data: rows.map(([period, price]) => ({ period, price })) },
});

describe("electricity prices", () => {
  const unavailable = /Electricity prices not available right now/;
  it.each([
    ["HTTP 500", () => json({ error: "EIA_API_KEY not configured" }, 500)],
    ["an empty answer", () => json({ mi: prices(), us: prices() })],
    ["no national series", () => json({ mi: prices(["2026-01", "21"]) })],
  ])("shows no price on %s", async (_name, answer) => {
    vi.stubGlobal("fetch", vi.fn(async () => answer()));
    const { container } = show(<EnergyPriceTracker />);
    await screen.findByText(unavailable, undefined, { timeout: 3000 });
    expect(container.textContent).not.toMatch(/¢|Live/);
  });

  it("gives up on a hung request after 10 seconds", async () => {
    const deadline = stubHungFetch();
    show(<EnergyPriceTracker />);
    deadline.abort();
    await screen.findByText(unavailable, undefined, { timeout: 3000 });
    expect(AbortSignal.timeout).toHaveBeenCalledWith(10_000);
  });

  it("shows what EIA sent, for months both series have", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        json({
          mi: prices(["2026-02", "22.5"], ["2026-01", "21.0"]),
          us: prices(["2026-01", "17.0"]),
        }),
      ),
    );
    const { container } = show(<EnergyPriceTracker />);
    await screen.findByText("21.0¢");
    expect(container.textContent).toContain("17.0¢");
    expect(container.textContent).not.toContain("22.5");
    expect(container.textContent).toContain("Jan '26 to Jan '26");
  });
});

describe("clinical trial search", () => {
  const search = () => {
    const view = show(<LiveTrialSearch />);
    fireEvent.click(screen.getByRole("button", { name: "Diabetes" }));
    return view;
  };

  it.each([
    ["HTTP 500", () => json({}, 500)],
    ["an answer with no list", () => json({})],
  ])("does not say none were found on %s", async (_name, answer) => {
    vi.stubGlobal("fetch", vi.fn(async () => answer()));
    const { container } = search();
    await screen.findByText(/Trial search not available right now/);
    expect(container.textContent).not.toMatch(/No recruiting trials found/);
  });

  it("times out a hung search", async () => {
    const deadline = stubHungFetch();
    search();
    deadline.abort();
    await screen.findByText(/Trial search not available right now/);
    expect(AbortSignal.timeout).toHaveBeenCalledWith(10_000);
  });

  it("says none only for an answered search", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => json({ studies: [], totalCount: 0 })),
    );
    search();
    await screen.findByText(/No recruiting trials found for "Diabetes"/);
  });

  it("counts every match, not the page", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => json({ totalCount: 64, studies: [{}] })),
    );
    const { container } = search();
    await waitFor(() =>
      expect(container.textContent).toContain("Showing 1 of 64 recruiting"),
    );
  });
});

describe("community events", () => {
  it("does not say there are no events when the request fails", async () => {
    events.answer = { data: null, error: new Error("down") };
    const { container } = show(<CommunityEventsPage />);
    await screen.findByText("Events not available right now", undefined, {
      timeout: 3000,
    });
    expect(container.textContent).not.toMatch(/No upcoming events found/);
  });

  it("says none for an answered, empty list", async () => {
    events.answer = { data: [], error: null };
    show(<CommunityEventsPage />);
    await screen.findByText("No upcoming events found");
  });

  it("does not count zero county events when the request fails", async () => {
    events.answer = { data: null, error: new Error("down") };
    show(
      <Routes>
        <Route path="/county/:slug" element={<CountyPage />} />
      </Routes>,
      "/county/kent",
    );
    await waitFor(
      () =>
        expect(
          screen.getByText("Upcoming Events").parentElement?.textContent,
        ).toContain("Not available"),
      { timeout: 15000 },
    );
  }, 20000);
});

describe("Consumers outage report", () => {
  it("stops checking after 10 seconds and says the feed is unavailable", async () => {
    const deadline = stubHungFetch();
    const { container } = show(<ConsumersOutageReports />);
    deadline.abort();
    await screen.findByText(/Outage feed unavailable/);
    expect(container.textContent).not.toMatch(/Checking/);
    expect(AbortSignal.timeout).toHaveBeenCalledWith(10_000);
  });
});
