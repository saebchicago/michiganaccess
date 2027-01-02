// What the recall and FEMA declaration cards claim about the records they show.
import type { ReactElement, ReactNode } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

vi.mock("@/components/layout/Layout", () => ({
  default: ({ children }: { children: ReactNode }) => <div>{children}</div>,
}));
vi.mock("@/components/layout/Breadcrumbs", () => ({ default: () => null }));
vi.mock("@/hooks/usePageMeta", () => ({ usePageMeta: () => {} }));
// Radix Select cannot be driven in jsdom.
vi.mock("@/components/ui/select", () => ({
  Select: ({ onValueChange }: { onValueChange: (v: string) => void }) => (
    <button onClick={() => onValueChange("Wayne")}>pick Wayne</button>
  ),
  SelectTrigger: () => null,
  SelectValue: () => null,
  SelectContent: () => null,
  SelectItem: () => null,
}));

import FDARecallFeed from "@/components/alerts/FDARecallFeed";
import DrugRecallAlerts from "@/components/health/DrugRecallAlerts";
import DisasterPage from "@/pages/DisasterPage";

const answer = (body: unknown) => {
  const fetch = vi.fn(
    async (_url: string) =>
      new Response(JSON.stringify(body), {
        headers: { "content-type": "application/json" },
      }),
  );
  vi.stubGlobal("fetch", fetch);
  return fetch;
};

const show = (ui: ReactElement) =>
  render(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter>{ui}</MemoryRouter>
    </QueryClientProvider>,
  );

const record = (status: string, n = 1) => ({
  recall_number: `F-${n}`,
  status,
  classification: "Class I",
  product_description: `Test cookies ${n}`,
  reason_for_recall: "Undeclared milk",
  recalling_firm: "Test Bakery",
  recall_initiation_date: "20261113",
  report_date: "20261202",
});

afterEach(() => vi.unstubAllGlobals());

describe.each([
  ["food", () => <FDARecallFeed />],
  ["drug", () => <DrugRecallAlerts />],
] as const)("%s recalls", (type, ui) => {
  it.each([
    ["Ongoing", "recall in progress", true],
    ["Completed", "product retrieved or corrected", false],
    ["Terminated", "FDA has ended the recall", false],
  ])(
    "states %s in words and warns only if ongoing",
    async (status, words, warns) => {
      answer({ results: [record(status)] });
      const { container } = show(ui());
      await screen.findByText("Test cookies 1");
      const text = container.textContent ?? "";
      expect(text).toContain(`Status: ${status} (${words})`);
      expect(text).toContain("Class I: reasonable probability");
      expect(text).toContain(
        "Recall initiated 11/13/2026. FDA report 12/02/2026.",
      );
      expect(container.querySelector(".lucide-triangle-alert") !== null).toBe(
        warns,
      );
      expect(container.querySelector(".bg-red-600") !== null).toBe(warns);
      expect(
        screen.getByRole("link", { name: /openFDA record F-1/ }),
      ).toHaveAttribute(
        "href",
        `https://api.fda.gov/${type}/enforcement.json?search=recall_number:%22F-1%22`,
      );
    },
  );

  it("asks only for ongoing recalls, newest report first", async () => {
    const fetch = answer({ results: [] });
    show(ui());
    await waitFor(() => expect(fetch).toHaveBeenCalled());
    expect(fetch.mock.calls[0][0]).toContain('status:"Ongoing"');
    expect(fetch.mock.calls[0][0]).toContain("sort=report_date:desc");
  });

  it("counts openFDA's total, not the page", async () => {
    answer({
      meta: { results: { total: 241 } },
      results: [record("Ongoing", 1), record("Ongoing", 2)],
    });
    const { container } = show(ui());
    await screen.findByText("Test cookies 2");
    expect(container.textContent).toContain(
      "Showing the 2 most recently reported of 241.",
    );
    expect(container.textContent).not.toMatch(/\b2 Active/);
  });
});

describe("FEMA county declarations", () => {
  const declarations = (count: number) => ({
    DisasterDeclarationsSummaries: Array.from({ length: count }, (_, i) => ({
      disasterNumber: i + 1,
      declarationDate: "2021-07-15",
      declarationTitle: `Flood ${i + 1}`,
      ihProgramDeclared: true,
      iaProgramDeclared: true,
      paProgramDeclared: true,
    })),
  });
  const open = async (count: number) => {
    answer(declarations(count));
    const view = show(<DisasterPage />);
    fireEvent.click(screen.getByRole("button", { name: "pick Wayne" }));
    await screen.findByText("Flood 1");
    return view;
  };

  it("lists every declaration it counts and names each program once", async () => {
    const { container } = await open(20);
    expect(container.textContent).toContain(
      "20 declaration(s) for Wayne County",
    );
    expect(container.querySelectorAll("tbody tr")).toHaveLength(20);
    expect(container.querySelector("tbody td:last-child")?.textContent).toBe(
      "Individual Assistance, Public Assistance",
    );
  });

  it("does not present the query limit as a total", async () => {
    const { container } = await open(50);
    expect(container.textContent).toContain(
      "50 most recent declarations for Wayne County (there may be more)",
    );
    expect(container.textContent).not.toContain("50 declaration(s)");
  });
});
