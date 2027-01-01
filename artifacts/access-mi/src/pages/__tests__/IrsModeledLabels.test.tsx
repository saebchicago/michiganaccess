import type { ReactNode } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";

vi.mock("@/components/layout/Layout", () => ({
  default: ({ children }: { children: ReactNode }) => <div>{children}</div>,
}));
vi.mock("@/components/layout/Breadcrumbs", () => ({ default: () => null }));
vi.mock("@/hooks/usePageMeta", () => ({ usePageMeta: () => {} }));

import IRSIncomeCard from "@/components/tools/IRSIncomeCard";
import ServiceAreaPage from "@/pages/ServiceAreaPage";
import ZipFinderPage from "@/pages/ZipFinderPage";

const at = (node: ReactNode, path = "/") =>
  render(<MemoryRouter initialEntries={[path]}>{node}</MemoryRouter>);

const modeled = { name: /Provenance: MODELED/ };

/** Open a label from the keyboard and return the text of its note. */
async function openNote(button: HTMLElement) {
  button.focus();
  await userEvent.keyboard("{Enter}");
  const note = screen.getByRole("dialog");
  expect(
    screen.getByRole("link", { name: /How this is calculated/ }),
  ).toHaveAttribute("href", "/methodology#michigan-irs-figures");
  return note.textContent;
}

async function csvFrom(button: HTMLElement) {
  let blob: Blob | undefined;
  URL.createObjectURL = vi.fn((b: Blob) => ((blob = b), "blob:x"));
  URL.revokeObjectURL = vi.fn();
  vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});
  await userEvent.click(button);
  const reader = new FileReader();
  return new Promise<string>((resolve) => {
    reader.onload = () => resolve(String(reader.result));
    reader.readAsText(blob!);
  });
}

afterEach(() => vi.restoreAllMocks());

describe("computed IRS figures are labelled MODELED with a method note", () => {
  it("ZIP Finder: EITC Rate column and CSV", async () => {
    at(<ZipFinderPage />);
    const header = screen.getByRole("columnheader", { name: /EITC Rate/ });
    expect(header.textContent).toContain("MODELED");
    const note = await openNote(screen.getByRole("button", modeled));
    expect(note).toMatch(/IRS publishes counts and dollar totals/);
    expect(note).toContain("Tax Year 2021");
    const csv = await csvFrom(screen.getByRole("button", { name: /Download CSV/ }));
    expect(csv.split("\n")[0]).toContain("EITC Rate % (MODELED by AccessMI from IRS SOI Tax Year 2021");
    expect(csv.split("\n")[0].split(",")).toHaveLength(10);
  });

  it("Service Area: average EITC rate, EITC column and CSV", async () => {
    at(<ServiceAreaPage />, "/service-area?zips=48201,48502");
    const [tile, column] = screen.getAllByRole("button", modeled);
    expect(screen.getByRole("columnheader", { name: /EITC %/ })).toContainElement(column);
    expect(await openNote(tile)).toMatch(/unweighted average/);
    await userEvent.keyboard("{Escape}");
    expect(await openNote(column)).toMatch(/IRS publishes counts and dollar totals/);
    await userEvent.keyboard("{Escape}");
    const csv = await csvFrom(screen.getByRole("button", { name: /Download CSV/ }));
    expect(csv.split("\n")[0]).toContain("EITC % (MODELED by AccessMI from IRS SOI Tax Year 2021");
  });

  it("Service Area: no IRS figures means no average, not 0.0%", () => {
    at(<ServiceAreaPage />, "/service-area?zips=49686");
    expect(screen.getByText("Avg EITC Rate").previousElementSibling).toHaveTextContent(
      "Not available",
    );
  });
});

describe("IRS averages say they are means and what they rest on", () => {
  it("shows return counts and the caution for a small base", () => {
    const { container } = at(<IRSIncomeCard zip="48502" />);
    const text = container.textContent;
    expect(text).toContain("IRS averages are means, not medians");
    expect(text).toContain("Mean of 440 returns.");
    expect(text).toContain("Mean of 30 itemizing returns.");
    expect(text).toContain("avg $207,300");
    expect(screen.getAllByText(/1,000 cut-off is AccessMI's choice/)).toHaveLength(2);
    expect(screen.getAllByRole("button", modeled)).toHaveLength(4);
  });

  it("omits the caution at 1,000 returns or more", () => {
    at(<IRSIncomeCard zip="48009" />);
    expect(screen.getByText("Mean of 2,800 itemizing returns.")).toBeInTheDocument();
    expect(screen.queryByText(/small base/)).not.toBeInTheDocument();
  });
});
