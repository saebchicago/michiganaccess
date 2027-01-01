/**
 * County help pages linked to /community-resources, which is not a route.
 * The catch-all "/:slug" county redirect rendered NotFound for it, and that
 * same catch-all is why check-links.mjs could not see the dead link: any
 * single-segment path matches a ":slug" pattern.
 *
 * This reads the page source and requires every literal internal link to
 * be a path registered in routes.ts, with no help from a parameter route.
 */

import { describe, it, expect } from "vitest";
import fs from "fs";
import path from "path";

const ROOT = path.resolve(__dirname, "../../..");
const read = (p: string) => fs.readFileSync(path.join(ROOT, p), "utf-8");

const registered = new Set(
  [...read("src/config/routes.ts").matchAll(/path:\s*"(\/[^":*]*)"/g)].map((m) => m[1]),
);
const links = [...read("src/pages/CountyHelpPage.tsx").matchAll(/\bto="(\/[^"#?]*)/g)].map(
  (m) => m[1],
);

describe("CountyHelpPage internal links", () => {
  it("finds the literal links on the page", () => {
    expect(links.length).toBeGreaterThan(0);
  });

  it.each(links)("%s is a registered route", (link) => {
    expect(registered.has(link)).toBe(true);
  });

  it("sends the resource links to the directory route", () => {
    expect(links).toContain("/resources");
    expect(links).not.toContain("/community-resources");
  });
});
