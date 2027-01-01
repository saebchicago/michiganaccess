import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { IntegrityBadge } from "@/components/chna/IntegrityBadge";
import { PlacesBaselineNote } from "@/components/zip/PlacesBaselineNote";

describe("MODELED label explanation", () => {
  it("opens from the keyboard with the note and the link to the fuller text", async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter>
        <IntegrityBadge
          label="MODELED"
          source="Example source"
          method="A short note on how."
          methodHref="/methodology#limitations"
        />
      </MemoryRouter>,
    );

    await user.tab();
    const button = screen.getByRole("button", {
      name: /provenance: modeled.*how this is calculated/i,
    });
    expect(button).toHaveFocus();
    await user.keyboard("{Enter}");

    expect(
      screen.getByRole("dialog", { name: "MODELED explanation" }),
    ).toHaveTextContent("A short note on how.");
    expect(
      screen.getByRole("link", { name: /how this is calculated/i }),
    ).toHaveAttribute("href", "/methodology#limitations");
  });

  it("explains why the Michigan figure is modeled and shows the survey check", async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter>
        <PlacesBaselineNote />
      </MemoryRouter>,
    );

    await user.click(screen.getByRole("button", { name: /provenance: modeled/i }));

    const note = screen.getByRole("dialog", { name: "MODELED explanation" });
    expect(note).toHaveTextContent(/no Michigan state row/);
    expect(note).toHaveTextContent(/83 county estimates/);
    expect(note).toHaveTextContent(/2025 release/);
    expect(note).toHaveTextContent(/uninsured ages 18-64 5\.9%/);
    expect(
      screen.getByRole("link", { name: /how this is calculated/i }),
    ).toHaveAttribute("href", "/methodology#michigan-places-figures");
  });
});
