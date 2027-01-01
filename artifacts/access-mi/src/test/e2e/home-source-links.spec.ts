import { test, expect } from "@playwright/test";

// The "Read the source" link under each home briefing card was painted over by
// the next card, so a tap on it opened a different page.
const SIZES = [
  { width: 412, height: 823 },
  { width: 1024, height: 768 },
  { width: 1350, height: 940 },
];

for (const theme of ["light", "dark"]) {
  for (const viewport of SIZES) {
    test(`home source links receive their own clicks (${viewport.width}px, ${theme})`, async ({
      page,
      baseURL,
    }) => {
      await page.setViewportSize(viewport);
      await page.addInitScript((mode) => {
        localStorage.setItem("accessmi_tour_seen", "true");
        localStorage.setItem("accessmi-theme", mode);
        localStorage.setItem("mi-theme", mode);
      }, theme);
      // Keep the test off the network: every outside address is a stub page.
      await page.route(
        (url) => url.origin !== new URL(baseURL!).origin,
        (route) =>
          route.fulfill({ contentType: "text/html", body: "<p>stub</p>" }),
      );

      const links = page.getByRole("link", { name: /^Read the source:/ });
      await page.goto("/");
      await expect(links.first()).toBeVisible();
      const count = await links.count();

      for (let i = 0; i < count; i++) {
        const link = links.nth(i);
        // Scroll on every attempt: sections above load late and move the link.
        await expect
          .poll(
            () =>
              link.evaluate((el) => {
                el.scrollIntoView({ block: "center" });
                const r = el.getBoundingClientRect();
                const x = r.left + r.width / 2;
                return [r.top + 2, r.top + r.height / 2, r.bottom - 2].every(
                  (y) => document.elementFromPoint(x, y) === el,
                );
              }),
            { message: `source link ${i + 1} is covered` },
          )
          .toBe(true);
      }

      for (let i = 0; i < count; i++) {
        await page.goto("/");
        const link = links.nth(i);
        const href = (await link.getAttribute("href"))!;
        await link.evaluate((el) => el.scrollIntoView({ block: "center" }));
        await link.click();
        await expect(page).toHaveURL(new URL(href, baseURL).href);
      }
    });
  }
}
