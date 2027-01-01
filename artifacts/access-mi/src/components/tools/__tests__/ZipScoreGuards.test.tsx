import { afterEach, describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import CommunityReportCard from "@/components/tools/CommunityReportCard";
import IRSIncomeCard from "@/components/tools/IRSIncomeCard";
import NeighborhoodHealthScore from "@/components/tools/NeighborhoodHealthScore";
import type { PlacesMeasure } from "@/lib/places-client";

const data = (year: string) =>
  [{ short_question_text: "Diabetes", data_value: 16.5, totalpopulation: 100, year }] as PlacesMeasure[];

const scoreCard = (year: string) =>
  render(
    <MemoryRouter>
      <NeighborhoodHealthScore zipCode="48201" data={data(year)} />
    </MemoryRouter>,
  );

async function reportCardHtml(year: string) {
  let html = "";
  vi.stubGlobal("open", () => ({
    document: { write: (s: string) => (html += s), close: () => {} },
    print: () => {},
  }));
  render(<CommunityReportCard zipCode="48201" data={data(year)} />);
  await userEvent.click(screen.getByRole("button", { name: /report card/i }));
  return html;
}

afterEach(() => vi.unstubAllGlobals());

describe("scores against the Michigan baseline", () => {
  it("shows a score for a ZIP from the baseline year", () => {
    scoreCard("2023");
    expect(screen.queryByText("Not available")).not.toBeInTheDocument();
    expect(screen.getByText("/100")).toBeInTheDocument();
  });

  it("withholds the Neighborhood Health Score for another year", () => {
    scoreCard("2024");
    expect(screen.getByText("Not available")).toBeInTheDocument();
    expect(screen.getByText(/different survey year/)).toBeInTheDocument();
    expect(screen.queryByText("/100")).not.toBeInTheDocument();
  });

  it("withholds the report card score for another year", async () => {
    const html = await reportCardHtml("2024");
    expect(html).toContain("Neighborhood Health Score: Not available");
    expect(html).not.toContain('class="score-num"');
    expect(html).not.toContain("Concerns:");
  });
});

describe("IRS income card", () => {
  it("renders the ZIP figures and no unsourced Michigan figure", () => {
    const { container } = render(<IRSIncomeCard zip="48201" />);
    expect(container.textContent).toContain("$28,500");
    expect(container.textContent).toMatch(/Michigan comparison figures are not available/);
    expect(container.textContent).not.toMatch(/MI avg|52,800|19\.2%|3,800/);
  });
});
