// An entrance fade leaves text below contrast for as long as it runs, and an
// accessibility scan (or a slow device) can see it then. On first render, no
// part of the page shell or the home page may start transparent.
import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { TooltipProvider } from "@/components/ui/tooltip";
import { CountyProvider } from "@/contexts/CountyContext";
import Index from "@/pages/Index";

const transparentAncestor = (el: Element | null) => {
  for (let e = el as HTMLElement | null; e; e = e.parentElement) {
    if (e.style.opacity && e.style.opacity !== "1") return e.tagName;
  }
  return null;
};

describe("home page first render", () => {
  it("starts at full opacity", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(() => new Promise(() => {})),
    );
    const { container } = render(
      <QueryClientProvider client={new QueryClient()}>
        <TooltipProvider>
          <MemoryRouter>
            <CountyProvider>
              <Index />
            </CountyProvider>
          </MemoryRouter>
        </TooltipProvider>
      </QueryClientProvider>,
    );
    const input = await vi.waitFor(() => {
      const el = container.querySelector("#hero-zip");
      expect(el).not.toBeNull();
      return el;
    });
    expect(transparentAncestor(input)).toBeNull();
    expect(
      transparentAncestor(screen.getByRole("heading", { level: 1 })),
    ).toBeNull();
    vi.unstubAllGlobals();
  });
});
