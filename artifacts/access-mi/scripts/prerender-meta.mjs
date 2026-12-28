#!/usr/bin/env node
/**
 * Post-build per-route HTML injection.
 *
 * Vite produces a single dist/index.html for the SPA. Crawlers and
 * link-preview generators that do not run JavaScript only ever see
 * the boilerplate <title>, <meta name="description">, and the empty
 * <body><div id="root"></div></body> from that one file. That is why
 * deep routes like /methodology, /health-map, and /transportation
 * have been appearing as the homepage in search snippets.
 *
 * This script copies dist/index.html into dist/<route>/index.html for
 * each entry in src/config/routeMeta.ts, then rewrites the head tags
 * (<title>, <meta name="description">, <link rel="canonical">, OG
 * and Twitter equivalents) and injects a visible route article (own
 * <h1>, summary and crawlable links) inside #root, which React replaces
 * on mount (scripts/lib/prerender-body.mjs), so raw HTML carries
 * route-specific content instead of the homepage shell.
 *
 * The SPA still mounts as normal in browsers that run JS. Netlify
 * serves a prerendered dist/methodology/index.html directly for
 * /methodology; valid routes without a file get a 200 rewrite from
 * dist/_redirects (generate-spa-rewrites.mjs) and anything else 404s.
 *
 * Invoked from package.json's `build` script:
 *     vite build && node scripts/prerender-meta.mjs
 */

import { mkdir, copyFile, readFile, writeFile, stat } from "node:fs/promises";
import { existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import {
  PRIMARY_HUBS,
  buildArticle,
  injectArticle,
  linkLabel,
} from "./lib/prerender-body.mjs";

const SITE_URL = "https://accessmi.org";

const here = path.dirname(fileURLToPath(import.meta.url));
const projectRoot = path.resolve(here, "..");
const distDir = path.join(projectRoot, "dist");
const indexPath = path.join(distDir, "index.html");
const routeMetaPath = path.join(projectRoot, "src/config/routeMeta.ts");
const countyProfilesPath = path.join(
  projectRoot,
  "src/data/michigan-county-profiles.ts",
);

const facilitiesPath = path.join(
  projectRoot,
  "src/data/verifiedHealthFacilities.json",
);
const mdhhsOfficesPath = path.join(
  projectRoot,
  "src/data/mdhhs-county-offices.generated.json",
);

/** County name -> county seat, from COUNTY_SEATS in src/data/michigan-county-seats.ts. */
async function loadCountySeats() {
  const src = await readFile(path.join(projectRoot, "src/data/michigan-county-seats.ts"), "utf8");
  const body = src.slice(src.indexOf("COUNTY_SEATS"), src.indexOf("};"));
  const seats = Object.fromEntries([...body.matchAll(/"([^"]+)":\s*"([^"]+)"/g)].map((m) => [m[1], m[2]]));
  if (Object.keys(seats).length !== 83) {
    throw new Error("Expected 83 county seats in src/data/michigan-county-seats.ts");
  }
  return seats;
}

/** County name -> offices, from the MDHHS county office directory. */
async function loadMdhhsOffices() {
  const raw = JSON.parse(await readFile(mdhhsOfficesPath, "utf8"));
  return {
    byCounty: new Map(Object.entries(raw.counties ?? {})),
    readOn: String(raw.provenance?.ingested_at ?? "").slice(0, 10),
  };
}
const regionsPath = path.join(projectRoot, "src/data/michigan-regions.ts");

/**
 * Verified care sites (CMS-certified hospitals + HRSA-active health center
 * sites) grouped by county, name-sorted like facilitiesInCounty() in
 * src/data/verifiedHealthFacilities.ts. Read-only: this script never edits
 * the extract, it only repeats rows the county help page already renders.
 */
async function loadFacilitiesByCounty() {
  const payload = JSON.parse(await readFile(facilitiesPath, "utf8"));
  const byCounty = new Map();
  for (const f of payload.facilities) {
    if (!byCounty.has(f.county)) byCounty.set(f.county, []);
    byCounty.get(f.county).push(f);
  }
  for (const list of byCounty.values()) {
    list.sort((a, b) => a.name.localeCompare(b.name));
  }
  const verified = new Date(payload.provenance.fetched_at)
    .toISOString()
    .slice(0, 10);
  return {
    byCounty,
    // Same wording as VERIFIED_FACILITY_SOURCE_LABEL in the TS module.
    sourceLabel: `CMS Hospital General Information + HRSA Health Center Sites [verified ${verified}]`,
  };
}

/** Lift id/name/description/counties out of MICHIGAN_REGIONS. */
async function loadRegions() {
  const src = await readFile(regionsPath, "utf8");
  const re =
    /id:\s*"([^"]+)",\s*name:\s*"([^"]+)",\s*description:\s*"([^"]+)",\s*counties:\s*\[([^\]]*)\]/g;
  const out = [];
  let m;
  while ((m = re.exec(src)) !== null) {
    out.push({
      id: m[1],
      name: m[2],
      description: m[3],
      counties: [...m[4].matchAll(/"([^"]+)"/g)].map((c) => c[1]),
    });
  }
  return out;
}

/** Mirrors countyToSlug in src/utils/countyUtils.ts and generate-sitemap.mjs. */
function countyToSlug(county) {
  return county.toLowerCase().replace(/\s+/g, "-").replace(/\./g, "");
}

function formatNumber(n) {
  return Number(n).toLocaleString("en-US");
}

/**
 * Lift name/population/cities/health figures out of COUNTY_PROFILES in
 * src/data/michigan-county-profiles.ts with a narrow regex, same approach
 * as loadRouteMeta: no TS tooling in the post-build step.
 *
 * Each entry in that file looks like:
 *   Wayne: {
 *     population: 1771063,
 *     majorCities: ["Detroit", "Dearborn"],
 *     countyType: "urban",
 *     healthHighlights: h("5.7%", "1,426:1", "15.4%"),
 *   },
 */
async function loadCountyProfiles() {
  const src = await readFile(countyProfilesPath, "utf8");
  const start = src.indexOf("COUNTY_PROFILES: Record<string, CountyProfile> = {");
  if (start < 0) {
    throw new Error(
      "Could not locate COUNTY_PROFILES in src/data/michigan-county-profiles.ts",
    );
  }
  const body = src.slice(start);
  const entryRe =
    /(?:^|\n)\s{2}(?:"([^"]+)"|([A-Za-z][\w]*))\s*:\s*\{\s*\n\s*population:\s*(\d+),[\s\S]*?countyType:\s*"([^"]+)",\s*\n\s*healthHighlights:\s*h\(\s*"([^"]*)"\s*,\s*"([^"]*)"\s*,\s*"([^"]*)"/g;
  const out = [];
  let m;
  while ((m = entryRe.exec(body)) !== null) {
    const name = m[1] ?? m[2];
    if (name === "DEFAULT_PROFILE") continue;
    out.push({
      name,
      population: Number(m[3]),
      countyType: m[4],
      uninsured: m[5],
      primaryCare: m[6],
      foodInsecurity: m[7],
    });
  }
  return out;
}

/**
 * Build a prerenderable meta entry per county so /county/<slug> ships its
 * own title, description, self-referencing canonical and noscript summary
 * in raw HTML. Before this, every county URL fell through Netlify's SPA
 * catch-all to dist/index.html and therefore declared the homepage as its
 * canonical - telling crawlers each county page was a duplicate of "/".
 *
 * Figures and their source labels are kept identical to what the county
 * page renders after hydration; the source names are spelled out because
 * this text is the only thing non-JS crawlers ever read.
 */
function countyRouteMeta(profile) {
  const slug = countyToSlug(profile.name);
  const pop = formatNumber(profile.population);
  return {
    path: `/county/${slug}`,
    title: `${profile.name} County, MI civic data | Access Michigan`,
    description:
      `${profile.name} County, Michigan: population ${pop}, uninsured ${profile.uninsured}, ` +
      `primary care ratio ${profile.primaryCare}, food insecurity ${profile.foodInsecurity}. Every figure sourced.`,
    h1: `${profile.name} County, Michigan`,
    summary:
      `Population ${pop} (U.S. Census Bureau Population Estimates, Vintage 2024). ` +
      `Uninsured rate ${profile.uninsured} (County Health Rankings 2025, SAHIE 2022, modeled estimate). ` +
      `Primary care ratio ${profile.primaryCare} (County Health Rankings 2025, AHRF 2021). ` +
      `Food insecurity ${profile.foodInsecurity} (County Health Rankings 2025, Map the Meal Gap 2022, modeled estimate). ` +
      `Health facility, environmental and community resource detail for ${profile.name} County loads in the interactive view.`,
    jsonLd: {
      "@context": "https://schema.org",
      "@type": "GovernmentService",
      name: `${profile.name} County Health & Community Resources`,
      serviceArea: {
        "@type": "AdministrativeArea",
        name: `${profile.name} County, Michigan`,
      },
      provider: {
        "@type": "Organization",
        name: "Access Michigan",
        description:
          "Independent civic data and education project. Not affiliated with the State of Michigan or any government agency.",
        url: SITE_URL,
      },
      url: `${SITE_URL}/county/${slug}/`,
    },
  };
}

/**
 * /county/<slug>/help - the full shortage-to-program page. Prerendered for
 * the same reason as the county page itself: without a real file the SPA
 * catch-all hands crawlers the homepage canonical. The noscript summary is
 * deliberately about how to get help, not about the statistics, because that
 * is what this URL is for.
 */
function plural(n, one, many) {
  return `${n} ${n === 1 ? one : many}`;
}

/**
 * Title, description and care-site phrase for /county/<slug>/help. Mirrors
 * countyHelpSeo() in src/utils/placeSeo.ts (what the page sets after
 * hydration); keep the two in step. The title only names a kind of care site
 * when the verified extract holds one in that county, and it never names a
 * health department: the repo holds no verified record of one. It names an
 * MDHHS office only when the MDHHS county office directory lists one, and a
 * city only when that single office's address is in it.
 */
function officeCity(offices, seat) {
  return offices.length === 1 && seat && offices[0].address.includes(` ${seat}, MI `) ? `, ${seat}` : "";
}

function countyHelpSeo(name, sites, offices = [], seat = "") {
  const officeCount = offices.length;
  const hospitals = sites.filter((f) => f.type === "hospital").length;
  const centers = sites.filter((f) => f.type === "fqhc").length;
  const kinds = [];
  if (hospitals > 0) kinds.push("hospitals");
  if (centers > 0) kinds.push("health centers");
  const counts = [];
  if (hospitals > 0) counts.push(plural(hospitals, "hospital", "hospitals"));
  if (centers > 0) counts.push(plural(centers, "health center site", "health center sites"));
  const title = officeCount > 0
    ? `${name} County MDHHS (DHS) ${officeCount > 1 ? "offices" : "office"}${officeCity(offices, seat)}: address and phone | Access Michigan`
    : kinds.length
    ? `${name} County, MI local help: ${kinds.join(", ")} and benefits | Access Michigan`
    : `${name} County, MI local help: benefits and assistance programs | Access Michigan`;
  const description =
    officeCount > 0
      ? counts.length
        ? `${name} County, Michigan local help: MDHHS office address and phone, ${counts.join(" and ")} with addresses and phone numbers (CMS, HRSA), ` +
          "and assistance programs. Call 2-1-1 anytime."
        : `${name} County, Michigan local help: MDHHS office address and phone, ` +
          "assistance programs matched to measured local needs, and nearby care options. Call 2-1-1 anytime."
      : counts.length
        ? `${name} County, Michigan local help: ${counts.join(" and ")} with addresses and phone numbers (CMS, HRSA), ` +
          "assistance programs, and how to reach MDHHS benefits. Call 2-1-1 anytime."
        : `${name} County, Michigan local help: assistance programs matched to measured local needs, ` +
          "nearby care options, and how to reach MDHHS benefits. Call 2-1-1 anytime.";
  return { title, description };
}

function countyHelpRouteMeta(profile, sites, sourceLabel, offices = [], officesReadOn = "", seat = "") {
  const slug = countyToSlug(profile.name);
  const { title, description } = countyHelpSeo(profile.name, sites, offices, seat);
  const page = {
    "@context": "https://schema.org",
    "@type": "GovernmentService",
    name: `${profile.name} County assistance programs`,
    serviceType: "Health, housing, food and coverage assistance",
    serviceArea: {
      "@type": "AdministrativeArea",
      name: `${profile.name} County, Michigan`,
    },
    provider: {
      "@type": "Organization",
      name: "Access Michigan",
      description:
        "Independent civic data and education project. Not affiliated with the State of Michigan or any government agency.",
      url: SITE_URL,
    },
    url: `${SITE_URL}/county/${slug}/help/`,
  };
  // MDHHS offices, each row copied from the MDHHS county office directory
  // with its own directory URL. Listed by Access Michigan, which is an
  // independent civic site, not MDHHS.
  const officeList = offices.length
    ? {
        "@context": "https://schema.org",
        "@type": "ItemList",
        name: `MDHHS offices serving ${profile.name} County, Michigan`,
        description:
          "Source: MDHHS county office directory. Listed by Access Michigan, an independent civic site, not part of MDHHS.",
        numberOfItems: offices.length,
        itemListElement: offices.map((o, i) => ({
          "@type": "ListItem",
          position: i + 1,
          item: {
            "@type": "GovernmentOffice",
            name: o.name,
            telephone: o.phone,
            // The directory prints street and city on one line with no
            // separator, so the address stays plain text, not a split
            // PostalAddress that would put the city in streetAddress.
            address: o.address,
            url: o.sourceUrl,
          },
        })),
      }
    : null;
  // Third-party care sites, each row copied from the verified extract. No
  // health department node: the repo holds no verified record of one.
  const careSites = sites.length
    ? {
        "@context": "https://schema.org",
        "@type": "ItemList",
        name: `Hospitals and health center sites in ${profile.name} County, Michigan`,
        description: `Source: ${sourceLabel}`,
        numberOfItems: sites.length,
        itemListElement: sites.map((f, i) => ({
          "@type": "ListItem",
          position: i + 1,
          item: {
            "@type": f.type === "hospital" ? "Hospital" : "MedicalClinic",
            name: f.name,
            ...(f.phone ? { telephone: f.phone } : {}),
            address: {
              "@type": "PostalAddress",
              ...(f.address ? { streetAddress: f.address } : {}),
              ...(f.city ? { addressLocality: f.city } : {}),
              addressRegion: "MI",
              ...(f.zip ? { postalCode: f.zip } : {}),
              addressCountry: "US",
            },
          },
        })),
      }
    : null;
  return {
    path: `/county/${slug}/help`,
    title,
    description,
    h1: `Get help in ${profile.name} County, Michigan`,
    summary:
      `Every shortage measured in ${profile.name} County with the programs that answer it: ` +
      "CMS-certified hospitals and HRSA health center sites located in the county, " +
      "community resource directory listings for the county, and assistance programs " +
      "labelled with their coverage area. Call 2-1-1 for a live referral at any time.",
    officeNote: offices.length
      ? `MDHHS ${offices.length > 1 ? "offices" : "office"} for ${profile.name} County: ` +
        offices.map((o) => `${o.name}, ${o.address}, ${o.phone}`).join("; ") +
        `. From the MDHHS county office directory, read ${officesReadOn}. ` +
        "Access Michigan is an independent civic site, not part of MDHHS. Call ahead to confirm hours. " +
        "Apply for or manage Medicaid, food and cash assistance at newmibridges.michigan.gov, or call 2-1-1."
      : `Looking for the ${profile.name} County MDHHS office? ` +
        "No office listing is shown for this county. " +
        "Apply for or manage Medicaid, food and cash assistance at newmibridges.michigan.gov, " +
        "find MDHHS at michigan.gov/mdhhs, or call 2-1-1 for the office that serves this county.",
    sites,
    sourceLabel,
    jsonLd: [page, officeList, careSites].filter(Boolean),
  };
}

function siteLine(f) {
  const kind = f.type === "fqhc" ? "health center" : "hospital";
  const where = [f.address, f.city].filter(Boolean).join(", ");
  return { text: `${f.name} (${kind})${where ? ` - ${where}` : ""}`, tel: f.phone };
}

/** "Southeast Michigan" stays as is; "Upper Peninsula" gains "of Michigan". */
function regionLabel(name) {
  return /michigan/i.test(name) ? `${name} region` : `${name} region of Michigan`;
}

/**
 * /region/<id>. Six pages that Search Console shows ranking but that used to
 * be served from the canonical-less SPA shell. Mirrors regionSeo() in
 * src/utils/placeSeo.ts. Text only: the region record, its county list and
 * links. No figure is introduced here.
 */
function regionRouteMeta(region) {
  const n = region.counties.length;
  const lead = region.counties.slice(0, 5).join(", ");
  const label = regionLabel(region.name);
  return {
    path: `/region/${region.id}`,
    title: `${label}: ${n} counties, health data and local help | Access Michigan`,
    description:
      `${label}: ${n} counties including ${lead}. Health benchmarks against state and national averages, ` +
      "hospitals and community resources, and a local help page for every county.",
    h1: region.name,
    summary: region.description,
    jsonLd: {
      "@context": "https://schema.org",
      "@type": "WebPage",
      name: `${label}: counties, health data and local help`,
      url: `${SITE_URL}/region/${region.id}/`,
      about: {
        "@type": "AdministrativeArea",
        name: /michigan/i.test(region.name) ? region.name : `${region.name}, Michigan`,
        containsPlace: region.counties.map((c) => ({
          "@type": "AdministrativeArea",
          name: `${c} County, Michigan`,
          url: `${SITE_URL}/county/${countyToSlug(c)}/`,
        })),
      },
      isPartOf: { "@type": "WebSite", name: "Access Michigan", url: SITE_URL },
    },
  };
}

function regionArticle(ctx, meta, region) {
  return buildArticle({
    h1: meta.h1,
    paragraphs: [
      meta.summary,
      `Counties in this region: ${region.counties.map((c) => `${c} County`).join(", ")}.`,
    ],
    sections: [
      {
        heading: `Counties in ${region.name}`,
        links: region.counties.map((c) => ({
          href: `/county/${countyToSlug(c)}/`,
          label: `${c} County`,
        })),
      },
      {
        heading: "Local help by county",
        links: region.counties.map((c) => ({
          href: `/county/${countyToSlug(c)}/help/`,
          label: `Get help in ${c} County`,
        })),
      },
      {
        heading: "Michigan regions",
        links: [
          { href: "/regions/", label: "All Michigan regions" },
          ...ctx.regions
            .filter((r) => r.id !== region.id)
            .map((r) => ({ href: `/region/${r.id}/`, label: r.name })),
        ],
      },
      hubSection(ctx, null),
    ],
  });
}



function escapeHtml(s) {
  return String(s)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function escapeAttr(s) {
  return escapeHtml(s);
}

/**
 * Parse src/config/routeMeta.ts without TS tooling. The file is a
 * plain TypeScript array literal and only uses string fields, so a
 * narrow regex lift is enough; this keeps the post-build step free
 * of a TS or esbuild dependency at runtime.
 */
async function loadRouteMeta() {
  const src = await readFile(routeMetaPath, "utf8");
  const arrStart = src.indexOf("ROUTE_META: RouteMeta[] = [");
  if (arrStart < 0) {
    throw new Error(
      "Could not locate ROUTE_META array in src/config/routeMeta.ts; the regex parser expected the literal 'ROUTE_META: RouteMeta[] = ['.",
    );
  }
  // Skip the literal `RouteMeta[]` type annotation by anchoring on the
  // `=` sign. Otherwise `indexOf("[")` lands on the `[]` in `RouteMeta[]`
  // and the bracket walker closes the array immediately.
  const eqIdx = src.indexOf("=", arrStart);
  const bodyStart = src.indexOf("[", eqIdx);
  let depth = 0;
  let end = -1;
  for (let i = bodyStart; i < src.length; i++) {
    const ch = src[i];
    if (ch === "[") depth++;
    else if (ch === "]") {
      depth--;
      if (depth === 0) {
        end = i;
        break;
      }
    }
  }
  if (end < 0) throw new Error("Unterminated ROUTE_META array");

  const body = src.slice(bodyStart + 1, end);
  const entries = [];
  // Each entry is a {...} object literal. Walk the braces.
  let i = 0;
  while (i < body.length) {
    const open = body.indexOf("{", i);
    if (open < 0) break;
    let d = 0;
    let close = -1;
    for (let j = open; j < body.length; j++) {
      if (body[j] === "{") d++;
      else if (body[j] === "}") {
        d--;
        if (d === 0) {
          close = j;
          break;
        }
      }
    }
    if (close < 0) break;
    entries.push(body.slice(open + 1, close));
    i = close + 1;
  }

  const fields = (entry) => {
    const out = {};
    const re = /(path|title|description|h1|summary)\s*:\s*"((?:\\.|[^"\\])*)"/g;
    let m;
    while ((m = re.exec(entry)) !== null) {
      out[m[1]] = m[2].replace(/\\"/g, '"').replace(/\\\\/g, "\\");
    }
    return out;
  };

  return entries
    .map(fields)
    .filter((r) => r.path && r.title && r.description && r.h1);
}

function rewriteHead(html, meta) {
  let out = html;

  // Title
  out = out.replace(
    /<title>[\s\S]*?<\/title>/i,
    `<title>${escapeHtml(meta.title)}</title>`,
  );

  // Description
  if (/<meta\s+name=["']description["'][^>]*>/i.test(out)) {
    out = out.replace(
      /<meta\s+name=["']description["'][^>]*>/i,
      `<meta name="description" content="${escapeAttr(meta.description)}" />`,
    );
  } else {
    out = out.replace(
      /<\/head>/i,
      `  <meta name="description" content="${escapeAttr(meta.description)}" />\n  </head>`,
    );
  }

  // Canonical. Trailing-slash policy matches scripts/generate-sitemap.mjs
  // and the runtime usePageMeta hook: every non-root, non-query path gets
  // a trailing slash so the build-time canonical a crawler reads from raw
  // HTML matches the one usePageMeta writes after hydration.
  const canonical = `${SITE_URL}${
    meta.path === "/" || meta.path.includes("?")
      ? meta.path
      : meta.path.endsWith("/")
        ? meta.path
        : `${meta.path}/`
  }`;
  if (/<link\s+rel=["']canonical["'][^>]*>/i.test(out)) {
    out = out.replace(
      /<link\s+rel=["']canonical["'][^>]*>/i,
      `<link rel="canonical" href="${escapeAttr(canonical)}" />`,
    );
  } else {
    out = out.replace(
      /<\/head>/i,
      `  <link rel="canonical" href="${escapeAttr(canonical)}" />\n  </head>`,
    );
  }

  // og:title / og:description / og:url
  const ogReplace = (prop, content) => {
    const re = new RegExp(
      `<meta\\s+property=["']${prop}["'][^>]*>`,
      "i",
    );
    const tag = `<meta property="${prop}" content="${escapeAttr(content)}" />`;
    if (re.test(out)) out = out.replace(re, tag);
    else out = out.replace(/<\/head>/i, `  ${tag}\n  </head>`);
  };
  ogReplace("og:title", meta.title);
  ogReplace("og:description", meta.description);
  ogReplace("og:url", canonical);

  // twitter:title / twitter:description
  const twReplace = (prop, content) => {
    const re = new RegExp(
      `<meta\\s+name=["']${prop}["'][^>]*>`,
      "i",
    );
    const tag = `<meta name="${prop}" content="${escapeAttr(content)}" />`;
    if (re.test(out)) out = out.replace(re, tag);
    else out = out.replace(/<\/head>/i, `  ${tag}\n  </head>`);
  };
  twReplace("twitter:title", meta.title);
  twReplace("twitter:description", meta.description);

  return out;
}

// Per-route JSON-LD blocks injected into prerendered HTML.
// Keys match routeMeta paths. Values are plain objects (serialized at inject time).
// MUST NOT: no GovernmentOrganization types; no affiliation with State of Michigan.
const ROUTE_JSONLD = {
  "/data-sources": {
    "@context": "https://schema.org",
    "@type": "DataCatalog",
    "name": "Access Michigan Open Data Registry",
    "description":
      "Registry of 41 verified public datasets used by the Access Michigan civic platform. Sources: U.S. Census Bureau, CDC, CMS, HRSA, County Health Rankings, USDA, EPA - covering all 83 Michigan counties.",
    "url": `${SITE_URL}/data-sources`,
    "license": `${SITE_URL}/methodology`,
    "creator": {
      "@type": "Organization",
      "name": "Access Michigan",
      "description":
        "Independent civic data and education project. Not affiliated with the State of Michigan or any government agency.",
      "url": SITE_URL,
    },
    "distribution": [
      {
        "@type": "DataDownload",
        "encodingFormat": "text/html",
        "contentUrl": `${SITE_URL}/data-sources`,
      },
    ],
    "spatialCoverage": { "@type": "Place", "name": "Michigan, United States" },
    "keywords": [
      "Michigan",
      "open data",
      "civic data",
      "health data",
      "county data",
      "83 counties",
    ],
  },
  "/brief": {
    "@context": "https://schema.org",
    "@type": "Dataset",
    "name": "Michigan County Civic Briefs",
    "description":
      "Citation-grade county brief for any of Michigan's 83 counties. Each statistic carries its source, vintage, and integrity label. Includes population (Census PEP), health facilities (CMS+HRSA), uninsured rate (ACS), food insecurity, primary care ratio, and economic hardship.",
    "url": `${SITE_URL}/brief`,
    "license": `${SITE_URL}/methodology`,
    "creator": {
      "@type": "Organization",
      "name": "Access Michigan",
      "description":
        "Independent civic data and education project. Not affiliated with the State of Michigan or any government agency.",
      "url": SITE_URL,
    },
    "spatialCoverage": { "@type": "Place", "name": "Michigan, United States" },
    "keywords": [
      "Michigan",
      "county brief",
      "civic data",
      "health data",
      "county data",
      "83 counties",
      "citation",
    ],
  },
};

// Inject a route-specific JSON-LD block into <head> if one is defined.
// Uses a marker comment pair so the script is safe to re-run (idempotent).
const JSONLD_MARKER_START = "<!-- prerender-jsonld:start -->";
const JSONLD_MARKER_END = "<!-- prerender-jsonld:end -->";

function injectRouteJsonLd(html, routePath, explicitSchema) {
  const schema = explicitSchema ?? ROUTE_JSONLD[routePath];
  if (!schema) return html;


  // Strip any previously injected block (idempotent re-runs)
  const stripped = html.replace(
    new RegExp(`${JSONLD_MARKER_START}[\\s\\S]*?${JSONLD_MARKER_END}\\s*`, "g"),
    "",
  );

  const block =
    `  ${JSONLD_MARKER_START}\n` +
    `  <script type="application/ld+json">\n` +
    `    ${JSON.stringify(schema, null, 2).replace(/\n/g, "\n    ")}\n` +
    `  </script>\n` +
    `  ${JSONLD_MARKER_END}\n`;

  return stripped.replace(/<\/head>/i, `${block}  </head>`);
}

const PRERENDER_MARKER_START = "<!-- prerender-meta:start -->";
const PRERENDER_MARKER_END = "<!-- prerender-meta:end -->";

function stripExistingNoscript(html) {
  // Make this script safe to re-run against an already-prerendered
  // dist/. Without this, each invocation appends another noscript
  // block, eventually surfacing the wrong h1 to crawlers.
  const re = new RegExp(
    `${PRERENDER_MARKER_START}[\\s\\S]*?${PRERENDER_MARKER_END}\\s*`,
    "g",
  );
  return html.replace(re, "");
}

function injectNoscript(html, _meta) {
  // A <noscript> note for readers without JavaScript. The route's own <h1>,
  // summary and links now ship as a visible article inside #root (see
  // scripts/lib/prerender-body.mjs), so the note carries no heading: one
  // <h1> per raw document, and no body text shared verbatim across routes
  // beyond this one line. Marker comments keep re-runs idempotent.
  const cleaned = stripExistingNoscript(html);
  const snippet =
    `${PRERENDER_MARKER_START}\n` +
    `    <noscript>\n` +
    `      <p>Interactive maps and tools on this page need JavaScript. Every dataset we publish is listed at <a href="${SITE_URL}/data-sources/">${SITE_URL}/data-sources/</a>.</p>\n` +
    `    </noscript>\n` +
    `    ${PRERENDER_MARKER_END}\n    `;

  if (/<div id=["']root["'][^>]*>/i.test(cleaned)) {
    return cleaned.replace(
      /<div id=["']root["'][^>]*>/i,
      (match) => `${snippet}${match}`,
    );
  }
  return cleaned;
}

/**
 * Link graph for the visible prerender article. Every page links the primary
 * hubs; hubs also list their child routes; the home page, /regions and /brief
 * list all 83 counties so county pages are discoverable from raw HTML.
 */
function buildLinkContext(routeMeta, countyProfiles) {
  const byPath = new Map(routeMeta.map((r) => [r.path, r]));
  const href = (p) =>
    p === "/" || p.includes("?") ? p : p.endsWith("/") ? p : `${p}/`;
  const hubs = PRIMARY_HUBS.filter((p) => byPath.has(p)).map((p) => ({
    path: p,
    href: href(p),
    label: p === "/" ? "Access Michigan home" : linkLabel(byPath.get(p).title),
  }));
  const counties = countyProfiles.map((c) => ({
    name: c.name,
    slug: countyToSlug(c.name),
  }));
  const topLevel = routeMeta
    .filter((r) => r.path !== "/" && r.path.split("/").filter(Boolean).length === 1)
    .map((r) => ({ href: href(r.path), label: linkLabel(r.title) }));
  return { byPath, href, hubs, counties, topLevel };
}

function hubSection(ctx, selfPath) {
  return {
    heading: "Access Michigan",
    links: ctx.hubs
      .filter((h) => h.path !== selfPath)
      .map((h) => ({ href: h.href, label: h.label })),
  };
}

function countyLinks(ctx, kind) {
  return ctx.counties.map((c) => ({
    href: kind === "brief" ? `/brief?county=${c.slug}` : `/county/${c.slug}/`,
    label: kind === "brief" ? `${c.name} County brief` : `${c.name} County`,
  }));
}

function staticRouteArticle(ctx, meta) {
  const paragraphs = [meta.summary, meta.description].filter(
    (p, i, arr) => p && arr.indexOf(p) === i,
  );
  const sections = [];
  if (meta.path === "/") {
    sections.push({ heading: "Explore", links: ctx.topLevel });
    sections.push({ heading: "Michigan counties", links: countyLinks(ctx, "county") });
  } else {
    const prefix = `${meta.path.replace(/\/$/, "")}/`;
    const children = [...ctx.byPath.values()]
      .filter((r) => r.path.startsWith(prefix) && r.path !== meta.path)
      .map((r) => ({ href: ctx.href(r.path), label: linkLabel(r.title) }));
    if (children.length) sections.push({ heading: "In this section", links: children });
    if (meta.path === "/regions") {
      sections.push({ heading: "Michigan counties", links: countyLinks(ctx, "county") });
    }
    if (meta.path === "/brief") {
      sections.push({ heading: "County briefs", links: countyLinks(ctx, "brief") });
    }
    sections.push(hubSection(ctx, meta.path));
  }
  return buildArticle({ h1: meta.h1, paragraphs, sections });
}

function countyArticle(ctx, meta, profile, kind) {
  const slug = countyToSlug(profile.name);
  const related =
    kind === "help"
      ? [
          { href: `/county/${slug}/`, label: `${profile.name} County civic data` },
          { href: `/brief?county=${slug}`, label: `${profile.name} County brief` },
          { href: "/benefits/", label: "Benefits" },
          { href: "/find-care/", label: "Find care" },
        ]
      : [
          { href: `/county/${slug}/help/`, label: `Get help in ${profile.name} County` },
          { href: `/brief?county=${slug}`, label: `${profile.name} County brief` },
          { href: "/regions/", label: "Michigan regions" },
        ];
  const lists =
    kind === "help" && meta.sites.length > 0
      ? [
          {
            heading: `Hospitals and health centers in ${profile.name} County`,
            items: meta.sites.map(siteLine),
            note: `Source: ${meta.sourceLabel}`,
          },
        ]
      : [];
  return buildArticle({
    h1: meta.h1,
    paragraphs: kind === "help" ? [meta.summary, meta.officeNote] : [meta.summary],
    lists,
    sections: [
      { heading: `${profile.name} County`, links: related },
      hubSection(ctx, null),
    ],
  });
}

/**
 * /brief?county=<slug>. The sitemap lists all 83 as canonical URLs, but
 * Netlify serves one file per path, so every one of them shipped the generic
 * /brief head. These files live at dist/brief-county/<slug>/index.html and the
 * brief-county edge function serves them for /brief?county=<slug>. Title,
 * description and H1 mirror BriefPage.tsx after hydration.
 */
function briefCountyMeta(profile) {
  const slug = countyToSlug(profile.name);
  return {
    path: `/brief?county=${slug}`,
    title: `${profile.name} County Brief | Access Michigan`,
    description: `Civic snapshot for ${profile.name} County, Michigan - key health, economic, and access metrics at a glance.`,
    h1: `${profile.name} County, at a glance.`,
    summary:
      `A citation-grade civic brief for ${profile.name} County, Michigan. ` +
      "Each statistic carries its source, data vintage and integrity label in the interactive view.",
  };
}

function briefCountyArticle(ctx, meta, profile) {
  const slug = countyToSlug(profile.name);
  return buildArticle({
    h1: meta.h1,
    paragraphs: [meta.summary, meta.description],
    sections: [
      {
        heading: `${profile.name} County`,
        links: [
          { href: `/county/${slug}/`, label: `${profile.name} County civic data` },
          { href: `/county/${slug}/help/`, label: `Get help in ${profile.name} County` },
          { href: "/brief/", label: "All county briefs" },
        ],
      },
      hubSection(ctx, null),
    ],
  });
}

async function main() {
  if (!existsSync(distDir)) {
    console.error(`[prerender-meta] dist/ not found at ${distDir}`);
    console.error("[prerender-meta] Run `vite build` before this script.");
    process.exit(1);
  }
  if (!existsSync(indexPath)) {
    console.error(`[prerender-meta] index.html not found at ${indexPath}`);
    process.exit(1);
  }

  const routeMeta = await loadRouteMeta();
  if (routeMeta.length === 0) {
    console.warn(
      "[prerender-meta] no entries in ROUTE_META; skipping per-route HTML.",
    );
    return;
  }

  const indexHtml = await readFile(indexPath, "utf8");
  const countyProfiles = await loadCountyProfiles();
  const facilities = await loadFacilitiesByCounty();
  const mdhhsOffices = await loadMdhhsOffices();
  const countySeats = await loadCountySeats();
  const regions = await loadRegions();
  const ctx = { ...buildLinkContext(routeMeta, countyProfiles), regions };

  // Always rewrite dist/index.html in place for the home route so the
  // homepage shell itself ships the canonical / og / twitter tags.
  const homeMeta = routeMeta.find((r) => r.path === "/");
  if (homeMeta) {
    const homeHtml = injectArticle(
      injectNoscript(rewriteHead(indexHtml, homeMeta), homeMeta),
      staticRouteArticle(ctx, homeMeta),
    );
    await writeFile(indexPath, homeHtml, "utf8");
  }

  let written = 0;
  for (const meta of routeMeta) {
    if (meta.path === "/") continue;
    const routeDir = path.join(distDir, meta.path.replace(/^\/+/, ""));
    await mkdir(routeDir, { recursive: true });
    const html = injectArticle(
      injectRouteJsonLd(
        injectNoscript(rewriteHead(indexHtml, meta), meta),
        meta.path,
      ),
      staticRouteArticle(ctx, meta),
    );
    await writeFile(path.join(routeDir, "index.html"), html, "utf8");
    written++;
  }

  // Dynamic /county/<slug> routes. These are advertised in sitemap.xml
  // (all 83) but had no static file, so Netlify's `/* -> /index.html`
  // catch-all served the homepage shell - complete with the homepage's
  // canonical - under every county URL. Writing a real file per county
  // makes the canonical self-referencing before JS runs.
  let countiesWritten = 0;
  let helpWritten = 0;
  let briefsWritten = 0;
  for (const profile of countyProfiles) {
    const sites = facilities.byCounty.get(profile.name) ?? [];
    for (const meta of [
      countyRouteMeta(profile),
      countyHelpRouteMeta(
        profile,
        sites,
        facilities.sourceLabel,
        mdhhsOffices.byCounty.get(profile.name) ?? [],
        mdhhsOffices.readOn,
        countySeats[profile.name],
      ),
    ]) {
      const kind = meta.path.endsWith("/help") ? "help" : "county";
      const routeDir = path.join(distDir, meta.path.replace(/^\/+/, ""));
      await mkdir(routeDir, { recursive: true });
      const html = injectArticle(
        injectRouteJsonLd(
          injectNoscript(rewriteHead(indexHtml, meta), meta),
          meta.path,
          meta.jsonLd,
        ),
        countyArticle(ctx, meta, profile, kind),
      );
      await writeFile(path.join(routeDir, "index.html"), html, "utf8");
      if (kind === "help") helpWritten++;
      else countiesWritten++;
    }

    const brief = briefCountyMeta(profile);
    const briefDir = path.join(distDir, "brief-county", countyToSlug(profile.name));
    await mkdir(briefDir, { recursive: true });
    const briefHtml = injectArticle(
      injectNoscript(rewriteHead(indexHtml, brief), brief),
      briefCountyArticle(ctx, brief, profile),
    );
    await writeFile(path.join(briefDir, "index.html"), briefHtml, "utf8");
    briefsWritten++;
  }
  if (countiesWritten < 83 || helpWritten < 83 || briefsWritten < 83) {
    console.error(
      `[prerender-meta] expected 83 county pages and 83 county help pages, parsed ${countiesWritten} and ${helpWritten}. ` +
        "COUNTY_PROFILES in src/data/michigan-county-profiles.ts may have changed shape.",
    );
    process.exit(1);
  }

  // /region/<id>: one file per region in MICHIGAN_REGIONS. Netlify serves an
  // existing file before the `/region/:regionId -> /spa-shell.html` rewrite,
  // so these six URLs get a self canonical while unknown ids keep the shell.
  if (regions.length < 6) {
    console.error(
      `[prerender-meta] expected 6 regions, parsed ${regions.length}. ` +
        "MICHIGAN_REGIONS in src/data/michigan-regions.ts may have changed shape.",
    );
    process.exit(1);
  }
  for (const region of regions) {
    const meta = regionRouteMeta(region);
    const routeDir = path.join(distDir, meta.path.replace(/^\/+/, ""));
    await mkdir(routeDir, { recursive: true });
    const html = injectArticle(
      injectRouteJsonLd(
        injectNoscript(rewriteHead(indexHtml, meta), meta),
        meta.path,
        meta.jsonLd,
      ),
      regionArticle(ctx, meta, region),
    );
    await writeFile(path.join(routeDir, "index.html"), html, "utf8");
  }

  console.log(
    `[prerender-meta] wrote ${regions.length} region per-route HTML files into dist/.`,
  );
  console.log(
    `[prerender-meta] wrote ${written} static + ${countiesWritten} county + ${helpWritten} county help + ${briefsWritten} county brief per-route HTML files into dist/.`,
  );

}

main().catch((err) => {
  console.error("[prerender-meta] failed:", err);
  process.exit(1);
});
