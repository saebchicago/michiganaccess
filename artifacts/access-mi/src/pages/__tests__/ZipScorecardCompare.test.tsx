import type { ReactNode } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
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

// Test fixture. The short_question_text strings are the ones the CDC PLACES
// ZCTA dataset (qnzd-25i4) returns for ACCESS2, DIABETES and OBESITY.
const rows = (
  zcta: string,
  uninsured: string,
  diabetes: string,
  obesity: string,
  year = "2023",
) =>
  [
    ["Health Insurance", uninsured],
    ["Diabetes", diabetes],
    ["Obesity", obesity],
  ].map(([short_question_text, data_value]) => ({
    locationid: zcta,
    short_question_text,
    data_value,
    year,
  }));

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

// The same measure names also appear on the health tab, so pick the table cell.
const cells = (label: string) =>
  Array.from(
    screen.getByText(label, { selector: "td" }).closest("tr")!.querySelectorAll("td"),
  )
    .slice(1)
    .map((td) => td.textContent);

describe("ZIP scorecard comparison table", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("fills the CDC PLACES rows for both ZIPs", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string) => ({
        ok: true,
        json: async () =>
          String(url).includes("locationid=48201")
            ? rows("48201", "8.9", "16.5", "40.1")
            : rows("49686", "5.5", "10.8", "34.8"),
      })),
    );
    renderAt("/zip/48201?compare=49686");

    await waitFor(() =>
      expect(cells("Uninsured Rate (ages 18-64)")).toEqual(["8.9%", "5.5%", "6.9%"]),
    );
    expect(cells("Diabetes")).toEqual(["16.5%", "10.8%", "11.9%"]);
    expect(cells("Obesity")).toEqual(["40.1%", "34.8%", "36.2%"]);
    expect(
      screen.getByRole("columnheader", { name: "Michigan (modeled)" }),
    ).toBeInTheDocument();
  });

  it("blanks the Michigan cell when a ZIP is from another survey year", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string) => ({
        ok: true,
        json: async () =>
          String(url).includes("locationid=48201")
            ? rows("48201", "8.9", "16.5", "40.1", "2024")
            : rows("49686", "5.5", "10.8", "34.8"),
      })),
    );
    renderAt("/zip/48201?compare=49686");

    await waitFor(() =>
      expect(cells("Diabetes")).toEqual(["16.5%", "10.8%", "N/A"]),
    );
    expect(cells("Obesity")[2]).toBe("N/A");
  });

  it("shows IRS-derived Michigan figures, and no unsourced rent figure", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => ({ ok: true, json: async () => [] })));
    renderAt("/zip/48201?compare=49686");

    await screen.findByRole("columnheader", { name: "Michigan (modeled)" });
    expect(cells("Avg AGI")[0]).toBe("$56,3234,480 returns");
    expect(cells("Avg AGI")[2]).toBe("$79,3684,782,570 returns");
    expect(cells("EITC Rate")[0]).toBe("35.9%");
    expect(cells("EITC Rate")[2]).toBe("19.5%");
    // One label per IRS row, beside the metric name, covers all three values.
    for (const label of ["Avg AGI", "EITC Rate"]) {
      expect(screen.getByText(label, { selector: "td" }).textContent).toContain("MODELED");
    }
    expect(screen.getByText(/IRS averages are means, not medians/)).toBeInTheDocument();
    expect(cells("Avg Rent (2BR)")[2]).toBe("Not available");
    expect(document.body.textContent).not.toMatch(/52,800|19\.2%|1,020/);
  });

  it("withholds Economic and Composite scores while a reference is unsourced", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => ({ ok: true, json: async () => [] })));
    renderAt("/zip/48201?compare=49686");

    await screen.findByRole("columnheader", { name: "Michigan (modeled)" });
    expect(cells("Composite Score *")[0]).toBe("Not available");
    expect(
      screen.getAllByText(/not recomputed this score against a sourced Michigan median household income/).length,
    ).toBeGreaterThan(0);
  });

  it("withholds the CDC-based scores when the ZIP survey year differs", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string) => ({
        ok: true,
        json: async () =>
          String(url).includes("locationid=48201")
            ? rows("48201", "8.9", "16.5", "40.1", "2024")
            : rows("49686", "5.5", "10.8", "34.8"),
      })),
    );
    renderAt("/zip/48201?compare=49686");

    await waitFor(() => expect(cells("Composite Score *")[0]).toBe("Not available"));
    expect(cells("Composite Score *")[1]).toBe("Not available");
    // Composite gauge, Health gauge, and the comparison note give the reason.
    expect(screen.getAllByText(/different survey year than AccessMI/).length).toBeGreaterThan(1);
  });

  it("says why an income or rent figure is N/A", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => ({ ok: true, json: async () => [] })));
    renderAt("/zip/48201?compare=49686");

    expect(
      await screen.findByText(/AccessMI has not loaded that\s+figure for the ZIP/),
    ).toBeInTheDocument();
    expect(cells("Avg Rent (2BR)")[1]).toBe("N/A");
  });
});
