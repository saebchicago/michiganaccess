/**
 * The Michigan FOIA letter template cited the wrong sections of the act.
 * Checked against the Michigan Legislature's text on 2027-01-01:
 *   MCL 15.235(2): respond within 5 business days after receiving the request
 *   MCL 15.235(5): what a written denial notice must contain
 *   MCL 15.234:    fees
 * The template is not exported, so this reads the source.
 */

import { describe, it, expect } from "vitest";
import fs from "fs";
import path from "path";

const src = fs.readFileSync(
  path.resolve(__dirname, "../FOIARequestBuilder.tsx"),
  "utf-8",
);

describe("Michigan FOIA letter citations", () => {
  it("cites 15.235(2) for the five-business-day response", () => {
    expect(src).toMatch(/Under MCL 15\.235\(2\), you are required to respond[^\n]*five \(5\) business days/);
  });

  it("cites 15.235(5) for the written explanation of a denial", () => {
    expect(src).toMatch(/written explanation as required by MCL 15\.235\(5\)/);
    expect(src).not.toMatch(/15\.235\(4\)/);
  });

  it("cites 15.234 only for fees", () => {
    const lines = src.split("\n").filter((l) => /MCL 15\.234/.test(l));
    expect(lines.length).toBeGreaterThan(0);
    for (const line of lines) expect(line).toMatch(/fee/i);
  });
});
