import type { ReactNode } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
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

import ZipScorecardPage from "@/pages/ZipScorecardPage";

function renderAt(path: string) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}>
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path="/zip/:zipcode" element={<ZipScorecardPage />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe("ZIP scorecard when CDC PLACES fails", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("shows no health, environment or composite score and no tier", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({ ok: false, status: 500, json: async () => ({}) }),
    );
    const { container } = renderAt("/zip/48126");

    expect(
      await screen.findByText(/Health, Environment and Composite scores are not available/),
    ).toBeInTheDocument();
    // Composite, Health and Environment; Economic still renders its gauge.
    expect(screen.getAllByText("Not available")).toHaveLength(3);
    expect(screen.getAllByText("/100")).toHaveLength(1);
    expect(container.textContent).not.toMatch(/Tier \d|bottom 40%|Priority Access|Critical Access/);
  });

  it("shows no composite or overlay in a comparison", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({ ok: false, status: 500, json: async () => ({}) }),
    );
    renderAt("/zip/48126?compare=48201");

    const row = (await screen.findByText("Composite Score *")).closest("tr");
    expect(row).toHaveTextContent("Not available");
    expect(screen.getByText(/Score overlay not available/)).toBeInTheDocument();
  });
});
