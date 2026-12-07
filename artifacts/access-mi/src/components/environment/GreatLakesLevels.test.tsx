import { render, screen } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, describe, expect, it, vi } from "vitest";
import GreatLakesLevels from "./GreatLakesLevels";

function renderCard() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <GreatLakesLevels />
    </QueryClientProvider>,
  );
}

afterEach(() => vi.unstubAllGlobals());

describe("GreatLakesLevels", () => {
  it.each([
    ["a failed request", () => Promise.reject(new Error("network"))],
    ["an HTTP error", async () => new Response("nope", { status: 503 })],
    [
      "an empty reading list",
      async () => new Response(JSON.stringify({ data: [] }), { status: 200 }),
    ],
  ])("shows an unavailable state, not stand-in levels, on %s", async (_n, impl) => {
    vi.stubGlobal("fetch", vi.fn(impl));
    renderCard();
    await screen.findByTestId("great-lakes-unavailable");
    const text = document.body.textContent ?? "";
    for (const fabricated of ["578.8", "601.9", "571.6"]) {
      expect(text).not.toContain(fabricated);
    }
    expect(screen.queryByText(/Tap to see all lakes/)).toBeNull();
  });

  it("renders the NOAA reading when one is returned", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        new Response(JSON.stringify({ data: [{ v: "579.25" }] }), { status: 200 }),
      ),
    );
    renderCard();
    await screen.findAllByText(/579\.3 ft|579\.2 ft/);
    expect(screen.queryByTestId("great-lakes-unavailable")).toBeNull();
  });
});
