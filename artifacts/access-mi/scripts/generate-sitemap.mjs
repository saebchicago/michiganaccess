#!/usr/bin/env node
/**
 * Generates public/sitemap.xml from:
 *   - Routes in src/config/routeMeta.ts
 *   - Metadata extensions/overrides in src/config/extraRouteMeta.json
 *   - All 83 Michigan county routes (/county/<slug>)
 *   - All 83 brief?county= canonicals (/brief?county=<slug>)
 *   - Every region in src/data/michigan-regions.ts (/region/<id>)
 *
 * Metadata overrides may explicitly remove a retired route from the sitemap.
 * lastmod is the build date, never hand-typed.
 */
import { writeFile, readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const projectRoot = path.resolve(here, "..");
const OUT = path.join(projectRoot, "public/sitemap.xml");
const ROUTE_META_PATH = path.join(projectRoot, "src/config/routeMeta.ts");
const EXTRA_META_PATH = path.join(projectRoot, "src/config/extraRouteMeta.json");

const REGIONS_PATH = path.join(projectRoot, "src/data/michigan-regions.ts");

const SITE_URL = "https://accessmi.org";
const BUILD_DATE = new Date().toISOString().split("T")[0];

const MI_COUNTIES_83 = [
  "Alcona", "Alger", "Allegan", "Alpena", "Antrim", "Arenac", "Baraga",
  "Barry", "Bay", "Benzie", "Berrien", "Branch", "Calhoun", "Cass",
  "Charlevoix", "Cheboygan", "Chippewa", "Clare", "Clinton", "Crawford",
  "Delta", "Dickinson", "Eaton", "Emmet", "Genesee", "Gladwin", "Gogebic",
  "Grand Traverse", "Gratiot", "Hillsdale", "Houghton", "Huron", "Ingham",
  "Ionia", "Iosco", "Iron", "Isabella", "Jackson", "Kalamazoo", "Kalkaska",
  "Kent", "Keweenaw", "Lake", "Lapeer", "Leelanau", "Lenawee", "Livingston",
  "Luce", "Mackinac", "Macomb", "Manistee", "Marquette", "Mason", "Mecosta",
  "Menominee", "Midland", "Missaukee", "Monroe", "Montcalm", "Montmorency",
  "Muskegon", "Newaygo", "Oakland", "Oceana", "Ogemaw", "Ontonagon",
  "Osceola", "Oscoda", "Otsego", "Ottawa", "Presque Isle", "Roscommon",
  "Saginaw", "St. Clair", "St. Joseph", "Sanilac", "Schoolcraft",
  "Shiawassee", "Tuscola", "Van Buren", "Washtenaw", "Wayne", "Wexford",
];

function countyToSlug(county) {
  return county.toLowerCase().replace(/\s+/g, "-").replace(/\./g, "");
}

async function loadRoutePaths() {
  const src = await readFile(ROUTE_META_PATH, "utf8");
  const paths = [];
  const re = /path\s*:\s*"(\/[^"]*)"/g;
  let m;
  while ((m = re.exec(src)) !== null) paths.push(m[1]);

  const extra = JSON.parse(await readFile(EXTRA_META_PATH, "utf8"));
  const excluded = new Set();
  for (const entry of extra) {
    if (typeof entry?.path !== "string" || !entry.path.startsWith("/")) {
      throw new Error("extraRouteMeta.json contains an invalid path");
    }
    if (entry.excludeFromSitemap === true) excluded.add(entry.path);
    else paths.push(entry.path);
  }
  return [...new Set(paths)].filter((routePath) => !excluded.has(routePath));
}

/** Region ids from MICHIGAN_REGIONS; prerender-meta.mjs writes a file for each. */
async function loadRegionIds() {
  const src = await readFile(REGIONS_PATH, "utf8");
  const ids = [...src.matchAll(/\bid:\s*"([a-z0-9-]+)",\s*name:/g)].map((m) => m[1]);
  if (ids.length === 0) throw new Error("no region ids parsed from michigan-regions.ts");
  return ids;
}

function trailingSlash(loc) {
  if (loc === "/" || loc.includes("?")) return loc;
  return loc.endsWith("/") ? loc : `${loc}/`;
}

function url(loc, { priority = "0.7", changefreq = "monthly", lastmod = null } = {}) {
  const normalized = trailingSlash(loc);
  const lastmodTag = lastmod ? `<lastmod>${lastmod}</lastmod>` : "";
  return `  <url><loc>${SITE_URL}${normalized}</loc>${lastmodTag}<changefreq>${changefreq}</changefreq><priority>${priority}</priority></url>`;
}

async function main() {
  const routePaths = await loadRoutePaths();
  const lines = ['<?xml version="1.0" encoding="UTF-8"?>', '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'];

  const priorities = {
    "/": { priority: "1.0", changefreq: "daily" },
    "/opportunity": { priority: "0.95", changefreq: "weekly" },
    "/find-care": { priority: "0.9", changefreq: "weekly" },
    "/financial-help": { priority: "0.9", changefreq: "weekly" },
    "/benefits": { priority: "0.9", changefreq: "weekly" },
    "/health-map": { priority: "0.9", changefreq: "weekly" },
    "/data-sources": { priority: "0.8", changefreq: "weekly" },
    "/brief": { priority: "0.8", changefreq: "weekly" },
    "/resources": { priority: "0.8", changefreq: "weekly" },
    "/health": { priority: "0.8", changefreq: "weekly" },
    "/environment": { priority: "0.8", changefreq: "weekly" },
    "/compare": { priority: "0.8", changefreq: "weekly" },
    "/zip-intelligence": { priority: "0.8", changefreq: "weekly" },
    "/data": { priority: "0.7", changefreq: "weekly" },
  };

  for (const p of routePaths) {
    const opts = priorities[p] ?? { priority: "0.6", changefreq: "monthly" };
    lines.push(url(p, { ...opts, lastmod: BUILD_DATE }));
  }

  lines.push("  <!-- Michigan county pages (83) -->");
  for (const county of MI_COUNTIES_83) {
    const slug = countyToSlug(county);
    lines.push(url(`/county/${slug}`, { priority: "0.8", changefreq: "weekly", lastmod: BUILD_DATE }));
  }

  lines.push("  <!-- County help pages (83) -->");
  for (const county of MI_COUNTIES_83) {
    const slug = countyToSlug(county);
    lines.push(url(`/county/${slug}/help`, { priority: "0.7", changefreq: "weekly", lastmod: BUILD_DATE }));
  }

  lines.push("  <!-- County brief canonicals (83) -->");
  for (const county of MI_COUNTIES_83) {
    const slug = countyToSlug(county);
    lines.push(url(`/brief?county=${slug}`, { priority: "0.7", changefreq: "monthly", lastmod: BUILD_DATE }));
  }

  const regionIds = await loadRegionIds();
  lines.push(`  <!-- Region pages (${regionIds.length}) -->`);
  for (const id of regionIds) {
    lines.push(url(`/region/${id}`, { priority: "0.7", changefreq: "weekly", lastmod: BUILD_DATE }));
  }

  lines.push("</urlset>");
  const xml = lines.join("\n") + "\n";
  await writeFile(OUT, xml, "utf8");

  const staticCount = routePaths.length;
  const countyCount = MI_COUNTIES_83.length;
  console.log(
    `✓ [generate-sitemap] wrote ${OUT.split("/").slice(-3).join("/")} ` +
    `(${staticCount} static + ${countyCount} county + ${countyCount} help + ${countyCount} brief + ${regionIds.length} region = ${staticCount + countyCount * 3 + regionIds.length} URLs, lastmod ${BUILD_DATE})`
  );
}

main().catch((err) => {
  console.error("[generate-sitemap] failed:", err.message);
  process.exit(1);
});
