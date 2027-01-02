import React from "react";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { MemoryRouter } from "react-router-dom";
import { DualAllocationBadge } from "@/components/shared/DualAllocationBadge";
import { DUAL_ELIGIBLE_ACS_VINTAGE } from "@/data/dualEligibleExposureFallback";
import { DUAL_ELIGIBLE_EXPOSURE_FALLBACK } from "@/data/dualEligibleExposureFallback";
import DualEligibleExposurePage from "../DualEligibleExposurePage";

vi.mock("@/components/layout/Layout", () => ({
  default: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));
vi.mock("@/hooks/usePageMeta", () => ({ usePageMeta: () => {} }));
vi.mock("@/hooks/useDualEligibleExposure", () => ({
  useDualEligibleExposure: () => ({ data: DUAL_ELIGIBLE_EXPOSURE_FALLBACK, isLoading: false }),
}));

const chip = () => screen.getByRole("button", { name: /provenance: modeled/i });
const note = () => screen.queryByRole("dialog", { name: "MODELED explanation" });
const renderChip = () =>
  render(
    <MemoryRouter>
      <DualAllocationBadge />
      <button type="button">after</button>
    </MemoryRouter>,
  );

describe("dual-eligible labels", () => {
  it("names the survey column and marks the allocations modeled", () => {
    render(
      <MemoryRouter>
        <DualEligibleExposurePage />
      </MemoryRouter>,
    );
    expect(
      screen.getByRole("button", {
        name: `ACS survey: Medicare plus Medicaid or other means-tested coverage, ages 35+ (${DUAL_ELIGIBLE_ACS_VINTAGE})`,
      }),
    ).toBeInTheDocument();
    // one per allocated column and one under the table
    expect(screen.getAllByRole("button", { name: /provenance: modeled/i })).toHaveLength(3);
    expect(document.body.textContent).not.toMatch(/dual-eligible (count|population \(ACS\))/i);
  });

  it("opens on keyboard focus, and Enter moves into the note and its method link", async () => {
    const user = userEvent.setup();
    renderChip();
    await user.tab();
    expect(chip()).toHaveFocus();
    expect(note()).toHaveTextContent(/Why modeled: not an enrollment record/);
    expect(note()).toHaveTextContent(/335,000 to 405,000, as recorded from KFF 2025 and MACPAC 2022/);
    expect(note()).toHaveTextContent(/differ from 2025 CMS enrollment counts by tens of percent/);
    await user.keyboard("{Enter}");
    const method = screen.getByRole("link", { name: /how this is calculated/i });
    await vi.waitFor(() => expect(method).toHaveFocus());
    expect(method).toHaveAttribute("href", "/methodology/dual-eligible-exposure");
    await user.keyboard("{Escape}");
    expect(note()).not.toBeInTheDocument();
    expect(chip()).toHaveFocus();
  });

  it("opens on hover and closes when the pointer leaves", async () => {
    const user = userEvent.setup();
    renderChip();
    await user.hover(chip());
    expect(note()).toBeInTheDocument();
    await user.unhover(chip());
    await vi.waitFor(() => expect(note()).not.toBeInTheDocument());
  });

  it("opens on tap and closes on a second tap", async () => {
    const user = userEvent.setup();
    renderChip();
    await user.pointer({ keys: "[TouchA]", target: chip() });
    expect(note()).toBeInTheDocument();
    await user.pointer({ keys: "[TouchA]", target: chip() });
    expect(note()).not.toBeInTheDocument();
  });

  it("can sit in the page flow below the chip, for the county card", async () => {
    const user = userEvent.setup();
    const { container } = render(
      <MemoryRouter>
        <DualAllocationBadge inline />
        <button type="button">after</button>
      </MemoryRouter>,
    );
    await user.tab();
    const panel = screen.getByRole("group", { name: "MODELED explanation" });
    expect(container).toContainElement(panel); // in the card, not a floating portal
    expect(chip()).toHaveAttribute("aria-expanded", "true");
    await user.keyboard("{Enter}");
    const method = screen.getByRole("link", { name: /how this is calculated/i });
    await vi.waitFor(() => expect(method).toHaveFocus());
    await user.keyboard("{Escape}");
    expect(panel).not.toBeInTheDocument();
    expect(chip()).toHaveFocus();
    await user.click(screen.getByRole("button", { name: "after" }));
    await user.click(chip());
    await user.click(screen.getByRole("button", { name: "after" }));
    expect(screen.queryByRole("group", { name: "MODELED explanation" })).not.toBeInTheDocument();
  });

  it("keeps the inline note open through a press elsewhere, then closes after the click", async () => {
    const user = userEvent.setup();
    const onClick = vi.fn();
    render(
      <MemoryRouter>
        <DualAllocationBadge inline />
        <button type="button" onClick={onClick}>below</button>
      </MemoryRouter>,
    );
    const panel = () => screen.queryByRole("group", { name: "MODELED explanation" });
    await user.click(chip());
    const below = screen.getByRole("button", { name: "below" });
    await user.pointer({ keys: "[MouseLeft>]", target: below });
    expect(panel()).toBeInTheDocument(); // nothing has moved yet
    await user.pointer({ keys: "[/MouseLeft]", target: below });
    expect(onClick).toHaveBeenCalledTimes(1);
    expect(panel()).not.toBeInTheDocument();
  });

  it("closes a hover-opened inline note on Escape with focus elsewhere", async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter>
        <button type="button">elsewhere</button>
        <DualAllocationBadge inline />
      </MemoryRouter>,
    );
    screen.getByRole("button", { name: "elsewhere" }).focus();
    await user.hover(chip());
    expect(screen.getByRole("group", { name: "MODELED explanation" })).toBeInTheDocument();
    await user.keyboard("{Escape}");
    expect(screen.queryByRole("group", { name: "MODELED explanation" })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "elsewhere" })).toHaveFocus();
  });
});
