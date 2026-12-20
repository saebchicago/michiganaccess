#!/usr/bin/env node
/**
 * Refresh the MDHHS county office listing from the state's own directory.
 *
 * WHY THIS EXISTS
 * ---------------
 * County help pages rank for searches like "dhs big rapids phone number",
 * but Access Michigan held no verified office record, so the pages could
 * only point at michigan.gov. MDHHS publishes one directory entry per
 * county office (mdhhs.michigan.gov/CompositeDirPub/VignetteView.aspx?id=N).
 * This script reads those entries and writes one record per office, each
 * carrying the exact directory URL it came from.
 *
 * SELECTION
 * ---------
 * - 80 counties: the single "<Name> County" entry.
 * - Genesee, Macomb, Oakland: their public service districts (the county
 *   entry repeats one district's address). Children's services and
 *   administration entries are left out: they are not where residents
 *   apply for or manage benefits.
 * - Wayne: its "Wayne - <Service Center>" entries, excluding CFS
 *   (children's services) and administrative units.
 *
 * FAIL-CLOSED
 * -----------
 * Nothing is written unless:
 * - every directory request succeeded (an HTTP error or network failure
 *   aborts, so a failed retrieval is never read as a closed office);
 * - every one of the 83 counties in src/data/census-geographies.ts resolves
 *   to at least one office with an address and a phone number;
 * - every configured Genesee, Macomb and Oakland district resolves;
 * - no office in the published file has disappeared. A real closure is
 *   accepted only with --allow-removals, after checking the directory.
 * Values are copied as published, never edited.
 *
 * Run:  node scripts/refresh-mdhhs-county-offices.mjs           (dry run)
 *       node scripts/refresh-mdhhs-county-offices.mjs --apply   (write)
 * Then: node scripts/generate-provenance-index.mjs
 */

import { readFileSync, realpathSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const projectRoot = path.resolve(here, "..");
const registryPath = path.join(projectRoot, "src/data/census-geographies.ts");
const outPath = path.join(projectRoot, "src/data/mdhhs-county-offices.generated.json");

const APPLY = process.argv.includes("--apply");
const ALLOW_REMOVALS = process.argv.includes("--allow-removals");
const DIRECTORY = "https://mdhhs.michigan.gov/CompositeDirPub/VignetteView.aspx?id=";
const ID_RANGE = [1, 320];
const DELAY_MS = 250;
const PHONE = /\(?\d{3}\)?[ -.]?\d{3}-\d{4}/g;

const DISTRICT_COUNTIES = {
  Genesee: [/Genesee - Union Street District/, /Genesee - Clio Road District/],
  Macomb: [/Macomb - Mt\. Clemens District/, /Macomb - Warren District/, /Macomb - Sterling Heights District/],
  Oakland: [/Oakland - Pontiac-Woodward District/, /Oakland - Southfield District/, /Oakland - Madison Heights District/],
};

function registryCounties() {
  const src = readFileSync(registryPath, "utf8");
  const block = src.slice(src.indexOf("MI_COUNTY_FIPS"), src.indexOf("};", src.indexOf("MI_COUNTY_FIPS")));
  return [...block.matchAll(/(?:"([^"]+)"|([A-Za-z.]+)):\s*"\d{3}"/g)].map((m) => m[1] ?? m[2]);
}

function toText(html) {
  return html
    .replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>|<!--[\s\S]*?-->/g, "")
    .replace(/<[^>]+>/g, " ")
    .replace(/&amp;/g, "&").replace(/&#39;/g, "'").replace(/&quot;/g, '"').replace(/&nbsp;/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/** The office's own block is the last "Address" block before "Report Abuse". */
export function parseEntry(text) {
  if (text.startsWith("Error:")) return null;
  const main = text.split(" Report Abuse")[0];
  const at = main.lastIndexOf(" Address ");
  if (at === -1) return null;
  const before = main.slice(0, at);
  let body = main.slice(at + " Address ".length);
  let cut = 0;
  for (const m of before.matchAll(new RegExp(PHONE.source + "|Ext\\.", "g"))) cut = m.index + m[0].length;
  let name = before.slice(cut).trim();
  if (name.includes("~")) name = name.split("~")[0].trim();
  // District entries print the parent county block first; keep only the
  // trailing "<County> - <District>" name.
  const district = name.match(/([A-Z][a-z]+ - .+)$/);
  if (district) name = district[1];
  name = name.replace(/\s+\d{1,3}$/, "").trim();
  body = body.replace(/^(District Manager |Division )?Director /, "");
  const addr = body.match(/^(.+?,\s*MI,?\s*\d{5})/);
  if (!addr) return null;
  const rest = body.slice(addr[0].length).split("Information Phone Fax Phone TDD Phone");
  const phones = rest.length === 2 ? rest[1].match(PHONE) ?? [] : [];
  return {
    name,
    address: addr[1].replace(/,\s*MI,/, ", MI").replace(/\s+/g, " ").trim(),
    phone: phones[0] ?? null,
  };
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function fetchAll() {
  const entries = [];
  const failures = [];
  for (let id = ID_RANGE[0]; id <= ID_RANGE[1]; id++) {
    try {
      const res = await fetch(DIRECTORY + id, { headers: { "User-Agent": "AccessMichigan-data-refresh" } });
      if (!res.ok) {
        failures.push(`id=${id} HTTP ${res.status}`);
      } else {
        const parsed = parseEntry(toText(await res.text()));
        if (parsed) entries.push({ ...parsed, sourceUrl: DIRECTORY + id });
      }
    } catch (err) {
      failures.push(`id=${id} ${err.message}`);
    }
    await sleep(DELAY_MS);
  }
  return { entries, failures };
}

export function selectOffices(entries, counties) {
  const out = {};
  const missing = [];
  for (const county of counties) {
    let picked;
    if (DISTRICT_COUNTIES[county]) {
      const found = DISTRICT_COUNTIES[county].map((re) => entries.find((e) => re.test(e.name)));
      // Every configured district must resolve, or the county is incomplete.
      picked = found.every((e) => e && e.address && e.phone) ? found : [];
    } else if (county === "Wayne") {
      picked = entries.filter(
        (e) => /^Wayne - /.test(e.name) && !/CFS|Administration/.test(e.name),
      );
    } else {
      const own = entries.filter((e) => e.name === `${county} County`);
      picked = own.length ? [own[0]] : [];
    }
    picked = picked.filter((e) => e.address && e.phone);
    if (!picked.length) missing.push(county);
    out[county] = picked.map(({ name, address, phone, sourceUrl }) => ({ name, address, phone, sourceUrl }));
  }
  return { offices: out, missing };
}

/** Offices in the published file that the new read no longer lists. */
export function removedOffices(previous, offices) {
  const removed = [];
  for (const [county, list] of Object.entries(previous ?? {})) {
    const now = new Set((offices[county] ?? []).map((o) => o.sourceUrl));
    for (const o of list) if (!now.has(o.sourceUrl)) removed.push(`${county}: ${o.name}`);
  }
  return removed;
}

function publishedCounties() {
  try {
    return JSON.parse(readFileSync(outPath, "utf8")).counties;
  } catch {
    return null;
  }
}

async function main() {
  const counties = registryCounties();
  if (counties.length !== 83) throw new Error(`registry lists ${counties.length} counties, expected 83`);
  const { entries, failures } = await fetchAll();
  if (failures.length) {
    console.error(`[mdhhs-offices] FAIL: ${failures.length} directory request(s) failed (${failures.slice(0, 5).join("; ")}). Nothing written.`);
    process.exit(1);
  }
  const { offices, missing } = selectOffices(entries, counties);
  if (missing.length) {
    console.error(`[mdhhs-offices] FAIL: incomplete or missing offices for ${missing.join(", ")}. Nothing written.`);
    process.exit(1);
  }
  const removed = removedOffices(publishedCounties(), offices);
  if (removed.length && !ALLOW_REMOVALS) {
    console.error(`[mdhhs-offices] FAIL: ${removed.length} published office(s) not found: ${removed.join("; ")}. Confirm each closure in the directory, then rerun with --allow-removals. Nothing written.`);
    process.exit(1);
  }
  const total = Object.values(offices).reduce((n, list) => n + list.length, 0);
  const payload = {
    provenance: {
      source_name: "Michigan Department of Health and Human Services county office directory",
      source_url: "https://mdhhs.michigan.gov/CompositeDirPub/",
      ingested_at: new Date().toISOString(),
      ingest_script: "scripts/refresh-mdhhs-county-offices.mjs",
      michigan_county_registry: "src/data/census-geographies.ts",
      michigan_county_registry_size: counties.length,
      office_count: total,
      value_label: "VERIFIED",
      populated: true,
      pending_reason: null,
      notes:
        "Addresses and information phone numbers copied as published in each office's directory entry (sourceUrl). Genesee, Macomb and Oakland list their service districts; Wayne lists its service centers. Children's services and administrative units are excluded.",
    },
    counties: offices,
  };
  console.log(`[mdhhs-offices] ${counties.length} counties, ${total} offices.`);
  if (APPLY) {
    writeFileSync(outPath, JSON.stringify(payload, null, 2) + "\n");
    console.log(`[mdhhs-offices] wrote ${path.relative(projectRoot, outPath)}`);
  } else {
    console.log("[mdhhs-offices] dry run; pass --apply to write.");
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(realpathSync(process.argv[1])).href) {
  await main();
}
