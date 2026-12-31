/**
 * Anchor guard for CLAIMS.md VERIFIED rows.
 * Each test asserts a distinctive snippet exists in the evidence file cited in
 * CLAIMS.md. If the anchor drifts (renamed constant, deleted copy, etc.) the
 * test fails  -  alerting that a claim needs re-verification or CLAIMS.md update.
 *
 * Mutation-proven: mutating any anchor text below causes exit 1 in the suite.
 */

import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, it, expect } from "vitest";

import { PUBLISHERS_TOTAL, SOURCES_TOTAL } from "@/data/sourcesRegistry";

const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, "../../..");

function read(rel: string) {
  return readFileSync(resolve(root, rel), "utf8");
}

describe("Claims anchor guard  -  VERIFIED rows", () => {
  // V-1: the source-count build assertion exists AND its declared
  // expectation still equals the live registry. Asserting the mechanism
  // plus a computed comparison beats pinning the integer here - the
  // literal already lives in platformConstants.ts and is enforced against
  // the registry by scripts/check-counts.mjs, and a third hardcoded copy
  // in this file only ever drifted.
  it("V-1: platformConstants.ts pins SOURCES_TOTAL to the live registry", () => {
    const src = read("src/config/platformConstants.ts");
    expect(src).toContain("SOURCES_TOTAL !== EXPECTED_SOURCE_COUNT");

    const declared = src.match(/EXPECTED_SOURCE_COUNT = (\d+)/);
    expect(declared, "EXPECTED_SOURCE_COUNT declaration").not.toBeNull();
    expect(Number(declared![1])).toBe(SOURCES_TOTAL);
  });

  // V-1b: the publisher count is asserted the same way, so copy that says
  // "organizations" can never silently borrow the feed count.
  it("V-1b: platformConstants.ts pins the publisher count too", () => {
    const src = read("src/config/platformConstants.ts");
    expect(src).toContain("PUBLISHERS_TOTAL !== EXPECTED_PUBLISHER_COUNT");

    const declared = src.match(/EXPECTED_PUBLISHER_COUNT = (\d+)/);
    expect(declared, "EXPECTED_PUBLISHER_COUNT declaration").not.toBeNull();
    expect(Number(declared![1])).toBe(PUBLISHERS_TOTAL);
    expect(PUBLISHERS_TOTAL).toBeLessThan(SOURCES_TOTAL);
  });

  // V-2: DATA_SOURCE_DISPLAY used in AboutPage
  it("V-2: AboutPage renders the source count from DATA_SOURCE_DISPLAY, not a literal", () => {
    const src = read("src/pages/AboutPage.tsx");
    expect(src).toContain("DATA_SOURCE_DISPLAY");
    expect(src).toContain("${DATA_SOURCE_DISPLAY} public data feeds.");
  });

  // V-3: AccessChat renders "Ask Access Michigan" and calls the civic-copilot
  // Netlify function (via src/lib/aiStream.ts), whose source is deployable.
  it("V-3: AccessChat renders 'Ask Access Michigan' and calls civic-copilot", () => {
    const src = read("src/components/AccessChat.tsx");
    expect(src).toContain("Ask Access Michigan");
    expect(src).toContain("CIVIC_COPILOT_URL");
    expect(read("src/lib/aiStream.ts")).toContain(
      '"/.netlify/functions/civic-copilot"',
    );
    expect(
      existsSync(resolve(root, "../../netlify/functions/civic-copilot.mjs")),
    ).toBe(true);
  });

  // V-4: Google Analytics was removed; the Analytics Hub is the only analytics.
  // index.html must carry no gtag/GTM loader and ga-init.js must be gone.
  it("V-4: index.html loads no Google Analytics or Tag Manager", () => {
    const src = read("index.html");
    expect(src).not.toMatch(/googletagmanager|google-analytics|gtag|ga-init/i);
    expect(existsSync(resolve(root, "public/ga-init.js"))).toBe(false);
  });

  // V-4b: first-party analytics is installed through the same-origin /_ah/
  // proxy, so script-src 'self' and connect-src 'self' cover it and the CSP
  // is not widened. The proxy rules must sit above the SPA catch-all
  // (Netlify evaluates redirects top-down, first match wins).
  it("V-4b: Analytics Hub tag is same-origin and its proxy rules precede the SPA fallback", () => {
    const html = read("index.html");
    expect(html).toContain(
      '<script defer src="/_ah/t.js" data-endpoint="/_ah/c"></script>',
    );
    const toml = readFileSync(resolve(root, "../../netlify.toml"), "utf8");
    const iScript = toml.indexOf('from = "/_ah/t.js"');
    const iCollect = toml.indexOf('from = "/_ah/c"');
    const iSpa = toml.indexOf('from = "/*"');
    expect(iScript).toBeGreaterThan(-1);
    expect(iCollect).toBeGreaterThan(-1);
    expect(iSpa).toBeGreaterThan(iCollect);
    expect(iCollect).toBeGreaterThan(iScript);
    // The tracker is vendored and served from this site; only the collector
    // is proxied to the analytics host.
    expect(toml).toContain('to = "/analytics-tracker.js"');
    expect(toml).not.toContain("saeb-analytics-hub.lovable.app/tracker.js");
    expect(toml).toContain(
      'to = "https://saeb-analytics-hub.lovable.app/api/public/collect"',
    );
    expect(toml.match(/force = true/g)?.length).toBe(2);
    // CSP must stay unwidened: no analytics-hub host in any header.
    const headerLines = toml
      .split("\n")
      .filter((l) => l.includes("Content-Security-Policy"));
    expect(headerLines.length).toBeGreaterThan(0);
    for (const l of headerLines) {
      expect(l).not.toContain("lovable.app");
      expect(l).not.toMatch(/googletagmanager|google-analytics|analytics\.google/);
    }
  });

  // V-4c: the vendored tracker is byte-for-byte the reviewed copy. Its
  // provenance (source, date, hash) is recorded beside the /_ah/t.js rule in
  // netlify.toml. Changing the file without re-review and a new pin fails here.
  it("V-4c: vendored analytics tracker matches its pinned sha256", () => {
    const PINNED_TRACKER_SHA256 =
      "50cc015279f33b5f7f00072f6e243063234fb6b38961761219151a1632cfe941";
    const bytes = readFileSync(resolve(root, "public/analytics-tracker.js"));
    expect(createHash("sha256").update(bytes).digest("hex")).toBe(
      PINNED_TRACKER_SHA256,
    );
    const toml = readFileSync(resolve(root, "../../netlify.toml"), "utf8");
    expect(toml).toContain(PINNED_TRACKER_SHA256);
  });

  // V-5: No ad network scripts in index.html
  it("V-5: index.html contains no ad-network script tags", () => {
    const src = read("index.html");
    expect(src).not.toMatch(/doubleclick|adsense|adsbygoogle|amazon-adsystem/);
  });

  // V-9: Independence claim in Footer
  it("V-9: Footer renders independence and non-affiliation disclaimer", () => {
    const src = read("src/components/layout/Footer.tsx");
    expect(src).toContain("Independent civic project.");
    expect(src).toContain("Not affiliated with any agency");
    expect(src).toContain("or health system");
  });

  // V-10: 83-county FIPS registry has exactly 83 entries
  it("V-10: census-geographies.ts contains exactly 83 three-digit FIPS codes", () => {
    const src = read("src/data/census-geographies.ts");
    const matches = src.match(/"[0-9]{3}"/g) ?? [];
    expect(matches.length).toBe(83);
  });

  // V-11: AirNow real-time hook fetches from Supabase proxy
  it("V-11: useAirQuality hook fetches airnow-proxy endpoint", () => {
    const src = read("src/hooks/useAirQuality.ts");
    expect(src).toContain("airnow-proxy");
  });

  // V-12: ClinicalTrials.gov live API client
  it("V-12: clinicaltrials-client.ts uses live clinicaltrials.gov API base", () => {
    const src = read("src/lib/clinicaltrials-client.ts");
    expect(src).toContain("clinicaltrials.gov/api/v2");
  });

  // V-14: EJScreen data file is present with source label
  it("V-14: ejscreen.ts declares EPA_EJSCREEN_SOURCE", () => {
    const src = read("src/data/ejscreen.ts");
    expect(src).toContain("EPA_EJSCREEN_SOURCE");
    expect(src).toContain("EPA EJSCREEN v2.3");
  });

  // V-15: CMS Hospital Compare in sourcesRegistry
  it("V-15: sourcesRegistry.ts contains CMS Hospital Compare entry", () => {
    const src = read("src/data/sourcesRegistry.ts");
    expect(src).toContain("CMS Hospital Compare");
  });

  // V-16: HRSA Data Warehouse in sourcesRegistry
  it("V-16: sourcesRegistry.ts contains HRSA Data Warehouse entry", () => {
    const src = read("src/data/sourcesRegistry.ts");
    expect(src).toContain("HRSA Data Warehouse");
  });

  // V-17: CDC PLACES in sourcesRegistry
  it("V-17: sourcesRegistry.ts contains CDC PLACES entry", () => {
    const src = read("src/data/sourcesRegistry.ts");
    expect(src).toContain("CDC PLACES");
  });

  // V-18: localStorage disclosure in PrivacyPage
  it("V-18: PrivacyPage discloses localStorage use", () => {
    const src = read("src/pages/PrivacyPage.tsx");
    expect(src).toContain("localStorage");
  });
});

describe("Claims anchor guard  -  FALSE-fixed rows", () => {
  it("F-1 fix: PrivacyPage discloses the pause without promising AI input retention terms", () => {
    const src = read("src/pages/PrivacyPage.tsx");
    expect(src).toContain("has paused its public AI chat and appeal-letter");
    expect(src).not.toContain("process data client-side. We do not store, transmit");
    expect(src).not.toContain("discarded immediately after generating a response");
  });
});
