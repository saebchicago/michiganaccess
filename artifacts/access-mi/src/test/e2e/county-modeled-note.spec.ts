import { test, expect, type Locator, type Page } from "@playwright/test";

// Moves to a control, waits, then presses slowly: the way a person does. The
// control must not move on the way there or between press and release.
async function pressLikeAPerson(page: Page, target: Locator) {
  await target.scrollIntoViewIfNeeded();
  const before = (await target.boundingBox())!;
  await page.mouse.move(before.x + before.width / 2, before.y + before.height / 2, { steps: 8 });
  await page.waitForTimeout(500);
  expect((await target.boundingBox())!.y).toBeCloseTo(before.y, 0);
  await page.mouse.down();
  await page.waitForTimeout(150);
  await page.mouse.up();
}

// The "why modeled" note on the county page sits in the page flow, so closing
// it moves what is below. These check that a press still reaches its target.
const DUAL_PAGE = /\/data\/dual-eligible-exposure$/;
const NOTE = "MODELED explanation";

async function openCounty(page: Page) {
  await page.goto("/county/wayne");
  const card = page
    .getByText("Modeled county share of the statewide", { exact: false })
    .locator("xpath=..");
  const chip = card.getByRole("button", { name: /provenance: modeled/i });
  const link = card.getByRole("link", { name: /View county distribution/ });
  const note = card.getByRole("group", { name: NOTE });
  await chip.scrollIntoViewIfNeeded();
  return { card, chip, link, note };
}

test.describe("county note with a mouse", () => {
  test("the distribution link works with the note open", async ({ page }) => {
    const { chip, link, note } = await openCounty(page);
    await chip.hover();
    await expect(note).toBeVisible();
    await pressLikeAPerson(page, link);
    await expect(page).toHaveURL(DUAL_PAGE);
  });

  test("a control below the note is not moved from under the pointer", async ({ page }) => {
    const { chip, note } = await openCounty(page);
    await chip.click();
    await expect(note).toBeVisible();
    // The first link on the page that comes after the note and is outside it.
    await note.evaluate((panel) => {
      const next = [...document.querySelectorAll<HTMLAnchorElement>("a[href^='/']")].find(
        (a) =>
          !panel.contains(a) &&
          panel.compareDocumentPosition(a) & Node.DOCUMENT_POSITION_FOLLOWING &&
          a.getClientRects().length > 0 &&
          a.getAttribute("href") !== location.pathname &&
          !a.textContent?.includes("View county distribution"),
      )!;
      next.setAttribute("data-below-note", next.getAttribute("href")!);
    });
    const below = page.locator("[data-below-note]");
    const href = (await below.getAttribute("data-below-note"))!;
    await pressLikeAPerson(page, below);
    await expect.poll(() => new URL(page.url()).pathname).toBe(href.split(/[?#]/)[0]);
  });

  test("Escape closes a hover-opened note while focus is elsewhere", async ({ page }) => {
    const { chip, note } = await openCounty(page);
    await chip.hover();
    await expect(note).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(note).toBeHidden();
  });
});

test.describe("county note on a phone", () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

  test("a tap opens the note with its method link clear of the bottom bars", async ({ page }) => {
    const { chip, note } = await openCounty(page);
    await chip.tap();
    const method = note.getByRole("link", { name: /How this is calculated/ });
    await expect(method).toBeVisible();
    // A trial tap fails if another element covers the link.
    await expect
      .poll(() =>
        method.evaluate((a) => {
          const r = a.getBoundingClientRect();
          return a.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2));
        }),
      )
      .toBe(true);
  });

  test("the distribution link works with the note open", async ({ page }) => {
    const { chip, link, note } = await openCounty(page);
    await chip.tap();
    await expect(note).toBeVisible();
    await link.tap();
    await expect(page).toHaveURL(DUAL_PAGE);
  });
});
