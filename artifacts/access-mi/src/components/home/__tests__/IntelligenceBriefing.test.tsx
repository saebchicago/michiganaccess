import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { DATA_STORIES } from "@/data/data-stories";

vi.mock("react-i18next", () => ({
  useTranslation: () => ({ t: (k: string) => k }),
}));

import IntelligenceBriefing from "@/components/home/IntelligenceBriefing";

// Each story's source link must name that story's own source. The label was
// once hardcoded, so the PFAS (EGLE) and corrections (MDOC) cards both read
// "Read the United For ALICE Michigan report" while linking elsewhere.
describe("IntelligenceBriefing source links", () => {
  it("labels every source link with its own story's source", () => {
    render(
      <MemoryRouter>
        <IntelligenceBriefing />
      </MemoryRouter>,
    );
    const shown = DATA_STORIES.slice(0, 3).filter((s) => s.sourceUrl);
    expect(shown.length).toBeGreaterThan(0);
    for (const story of shown) {
      const link = screen.getByRole("link", { name: `Read the source: ${story.source}` });
      expect(link.getAttribute("href")).toBe(story.sourceUrl);
    }
  });
});
