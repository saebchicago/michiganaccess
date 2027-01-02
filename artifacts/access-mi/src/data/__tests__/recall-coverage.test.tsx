// The Michigan food recall list and the "none" wording of both recall cards.
// fixtures/openfda-recalls.json holds saved openFDA responses, records trimmed.
import type { ReactElement } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import FDARecallFeed, {
  inclusionReasons,
} from "@/components/alerts/FDARecallFeed";
import DrugRecallAlerts from "@/components/health/DrugRecallAlerts";
import saved from "./fixtures/openfda-recalls.json";

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status });
const notFound = () => json(saved.notFound, 404);

type Route = "list" | "nationwide" | "named" | "firm" | "drugCheck";
const route = (url: string): Route => {
  if (url.includes("/drug/"))
    return url.includes("count=") ? "drugCheck" : "list";
  if (url.includes("count="))
    return url.includes("search=state") ? "firm" : "named";
  return url.includes("+NOT+") ? "nationwide" : "list";
};

/** Counts as they would read with nothing ongoing. */
const ended = (counts: { term: string; count: number }[]) =>
  json({ results: counts.filter((c) => c.term !== "Ongoing") });

function serve(overrides: Partial<Record<Route, () => Response>> = {}) {
  const answers: Record<Route, () => Response> = {
    list: () => json(saved.list),
    nationwide: () =>
      json({
        meta: { results: { total: saved.nationwideTotal } },
        results: [{}],
      }),
    named: () => ended(saved.namedCounts),
    firm: () => ended(saved.firmCounts),
    drugCheck: () => ended(saved.drugCounts),
    ...overrides,
  };
  const fetch = vi.fn(async (url: string) => answers[route(url)]());
  vi.stubGlobal("fetch", fetch);
  return fetch;
}

const show = (ui: ReactElement) =>
  render(
    <QueryClientProvider
      client={
        new QueryClient({ defaultOptions: { queries: { retryDelay: 0 } } })
      }
    >
      {ui}
    </QueryClientProvider>,
  );

afterEach(() => vi.unstubAllGlobals());

describe("Michigan food recall coverage", () => {
  it("searches distribution text and the firm address, and counts nationwide apart", async () => {
    const fetch = serve();
    const { container } = show(<FDARecallFeed />);
    await waitFor(() =>
      expect(container.textContent).toContain(
        "Not listed above: 164 other ongoing food recall(s) described as distributed nationwide",
      ),
    );
    const urls = fetch.mock.calls.map(([url]) => url);
    expect(urls).toHaveLength(2);
    const michigan = '(distribution_pattern:("Michigan"+"MI")+state:"MI")';
    expect(urls.find((u) => route(u) === "list")).toBe(
      `https://api.fda.gov/food/enforcement.json?search=status:"Ongoing"+AND+${michigan}&limit=1000&sort=report_date:desc`,
    );
    const nationwide = urls.find((u) => route(u) === "nationwide");
    expect(nationwide).toContain(`+AND+NOT+${michigan}&limit=1`);
    for (const phrase of ["nationwide", "throughout the U.S.", "all 50 states"])
      expect(nationwide).toContain(`"${phrase}"`);
  });

  it("says why each record is listed", () => {
    const why = saved.list.results.map((r) => [
      r.recall_number,
      inclusionReasons({
        state: r.state,
        distribution: r.distribution_pattern,
      } as Parameters<typeof inclusionReasons>[0]),
    ]);
    expect(why.slice(0, 3)).toEqual([
      ["H-0237-2027", ["Distribution names Michigan", "Michigan-based firm"]],
      ["H-0194-2027", ["Michigan-based firm"]],
      ["F-1828-2018", ["Michigan-based firm"]],
    ]);
    // The full state name and the abbreviation both count.
    expect(why[3][1]).toContain("Distribution names Michigan");
    expect(why[4][1]).toContain("Distribution names Michigan");
  });

  it("does not read other words as the abbreviation", () => {
    const reasons = (distribution: string) =>
      inclusionReasons({ state: "NY", distribution } as Parameters<
        typeof inclusionReasons
      >[0]);
    expect(reasons("Miami, FL and Mission, TX")).toEqual([]);
    expect(reasons("Nationwide")).toEqual([]);
  });

  it("shows a record once, with its reasons and openFDA's total", async () => {
    serve({
      list: () =>
        json({
          meta: saved.list.meta,
          results: [...saved.list.results, saved.list.results[0]],
        }),
    });
    const { container } = show(<FDARecallFeed />);
    await screen.findByText(/openFDA record H-0237-2027 \(JSON\)/);
    expect(screen.getAllByRole("listitem")).toHaveLength(5);
    expect(container.textContent).toContain(
      "Showing the 5 most recently reported of 204.",
    );
    expect(screen.getAllByText("Michigan-based firm")).toHaveLength(3);
  });

  it("adds a page at a time", async () => {
    serve({
      list: () =>
        json({
          meta: { results: { total: 20 } },
          results: Array.from({ length: 20 }, (_, i) => ({
            ...saved.list.results[0],
            recall_number: `T-${i}`,
          })),
        }),
    });
    const { container } = show(<FDARecallFeed />);
    await screen.findByText(/openFDA record T-0 /);
    expect(screen.getAllByRole("listitem")).toHaveLength(8);
    fireEvent.click(screen.getByRole("button", { name: "Show 8 more recalls" }));
    expect(document.activeElement).toBe(screen.getAllByRole("listitem")[8]);
    fireEvent.click(screen.getByRole("button", { name: "Show 4 more recalls" }));
    expect(screen.getAllByRole("listitem")).toHaveLength(20);
    // The button is gone, and focus is on the first row it revealed.
    expect(document.activeElement).toBe(screen.getAllByRole("listitem")[16]);
    expect(container.textContent).toContain("Showing all 20.");
    expect(container.textContent).toContain(
      'for example online sales or "nationwide" wording',
    );
  });

  it("can show all of a long description or distribution list", async () => {
    const long = `Sold in ${"OH ".repeat(80)}and MI`;
    serve({
      list: () =>
        json({
          results: [
            { ...saved.list.results[0], distribution_pattern: long },
          ],
        }),
    });
    const { container } = show(<FDARecallFeed />);
    const more = await screen.findByRole("button", {
      name: /Show more of the distribution list/,
    });
    expect(container.textContent).not.toContain("and MI");
    expect(more).toHaveAttribute("aria-expanded", "false");
    fireEvent.click(more);
    expect(container.textContent).toContain(long);
    expect(more).toHaveAttribute("aria-expanded", "true");
  });

  it.each([
    ["HTTP error", () => json({}, 503)],
    ["other 404", () => json({ error: { code: "OTHER" } }, 404)],
  ])("never shows zero nationwide on %s", async (_name, answer) => {
    serve({ nationwide: answer });
    const { container } = show(<FDARecallFeed />);
    await waitFor(() =>
      expect(container.textContent).toContain(
        "The count of nationwide recalls is not available right now.",
      ),
    );
    expect(container.textContent).not.toMatch(/Not listed above/);
  });
});

const counts =
  (...terms: [string, number][]) =>
  () =>
    json({ results: terms.map(([term, count]) => ({ term, count })) });

describe.each([
  [
    "food",
    () => <FDARecallFeed />,
    ["named", "firm"] as Route[],
    /No ongoing food recalls naming Michigan, or by Michigan-based firms, in openFDA right now/,
  ],
  [
    "drug",
    () => <DrugRecallAlerts />,
    ["drugCheck"] as Route[],
    /No ongoing Class I drug recalls in openFDA right now/,
  ],
])("%s recall card with no matches", (_name, ui, checks, none) => {
  it("says none once every check answers", async () => {
    const fetch = serve({ list: notFound });
    show(ui());
    await screen.findByText(none);
    expect(
      fetch.mock.calls.filter(([url]) => url.includes("count=status.exact")),
    ).toHaveLength(checks.length);
  });

  const broken: [string, Partial<Record<Route, () => Response>>][] = [
    ["a 404 without NOT_FOUND", { list: () => json({}, 404) }],
    ["a 200 with an empty list", { list: () => json({ results: [] }) }],
    ...checks.flatMap(
      (check): [string, Partial<Record<Route, () => Response>>][] =>
        (
          [
            ["fails", () => json({}, 500)],
            ["is not found", notFound],
            ["has no results", counts()],
            ["has no ended recalls", counts(["Completed", 5])],
            ["counts zero ended", counts(["Terminated", 0])],
            ["still counts ongoing", counts(["Terminated", 9], ["Ongoing", 1])],
            ["has an unknown status", counts(["Terminated", 9], ["Open", 1])],
          ] as [string, () => Response][]
        ).map(([what, answer]) => [
          `the ${check} check ${what}`,
          { list: notFound, [check]: answer },
        ]),
    ),
  ];
  it.each(broken)("reads not available when %s", async (_what, overrides) => {
    serve(overrides);
    const { container } = show(ui());
    await screen.findByText(/(Recalls|Drug recalls) not available right now/i);
    expect(container.textContent).not.toMatch(none);
  });
});
