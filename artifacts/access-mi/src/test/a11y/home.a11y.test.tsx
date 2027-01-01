import { describe, it, expect, vi } from "vitest";
import { render } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { axe } from "vitest-axe";

vi.mock("@/components/layout/Layout", () => ({
  default: ({ children }: { children: React.ReactNode }) => (
    <div data-testid="layout">{children}</div>
  ),
}));
vi.mock("@/hooks/usePageMeta", () => ({
  usePageMeta: () => {},
}));
vi.mock("@/hooks/useOutageData", () => ({
  useOutageData: () => ({ data: undefined }),
}));
vi.mock("@/hooks/useFacilities", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/hooks/useFacilities")>()),
  useFacilities: () => ({ data: [], isLoading: false, error: null }),
}));
vi.mock("@/hooks/useCommunityResources", () => ({
  useCommunityResources: () => ({ data: [], isLoading: false, error: null }),
}));
vi.mock("@/contexts/CountyContext", () => ({
  useCounty: () => ({ county: null, setCounty: vi.fn() }),
  MICHIGAN_COUNTIES: ["Wayne"],
}));
vi.mock("react-i18next", () => ({
  useTranslation: () => ({ t: (k: string) => k }),
}));

import Index from "@/pages/Index";
import { EDITORIAL } from "@/components/home/editorialTheme";

describe("Home page - a11y", () => {
  it("Index has no a11y violations", async () => {
    const { container } = render(
      <MemoryRouter>
        <Index />
      </MemoryRouter>,
    );
    const results = await axe(container);
    expect(results).toHaveNoViolations();
  }, 15000);

  // axe cannot compute color contrast in jsdom, so measure the reader-mode
  // tabs directly: the inactive label is translucent emerald over the
  // translucent tablist fill over the cream page.
  it("inactive reader-mode tab text meets 4.5:1 contrast", () => {
    const { getByRole } = render(
      <MemoryRouter>
        <Index />
      </MemoryRouter>,
    );
    const tab = getByRole("tab", { name: "Analyst" });
    const page = hexToRgb(EDITORIAL.cream);
    const fill = over(
      parseColor(tab.parentElement!.style.backgroundColor),
      page,
    );
    const text = over(parseColor(tab.style.color), fill);
    expect(contrast(text, fill)).toBeGreaterThanOrEqual(4.5);
  });
});

type Rgb = [number, number, number];
type Rgba = [number, number, number, number];

function hexToRgb(hex: string): Rgb {
  return [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)) as Rgb;
}

function parseColor(css: string): Rgba {
  const [r, g, b, a = 1] = css.match(/[\d.]+/g)!.map(Number);
  return [r, g, b, a];
}

function over([r, g, b, a]: Rgba, base: Rgb): Rgb {
  return [r, g, b].map((c, i) => c * a + base[i] * (1 - a)) as Rgb;
}

function contrast(x: Rgb, y: Rgb): number {
  const lum = (rgb: Rgb) => {
    const [r, g, b] = rgb.map((c) => {
      const v = c / 255;
      return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  const [hi, lo] = [lum(x), lum(y)].sort((m, n) => n - m);
  return (hi + 0.05) / (lo + 0.05);
}
