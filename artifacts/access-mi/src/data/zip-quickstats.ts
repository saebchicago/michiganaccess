/**
 * ZIP quick stats for 30 major Michigan ZIPs.
 *
 * Population, median household income and median gross rent are Census ACS
 * 5-Year ZCTA estimates, read from acs-key-indicators.generated.ts
 * (regenerate with scripts/refresh-acs-key-indicators.mjs).
 *
 * City income tax, property tax estimate and graduation rate are withheld
 * (null): the typed figures this file used to carry could not be reproduced
 * from a primary source.
 */
import { getReliability } from "@/lib/reliability";
import { ACS_KEY_VINTAGE, ACS_ZCTA_INDICATORS } from "./acs-key-indicators.generated";

export const ZIP_QUICKSTATS_SOURCE = `Census ACS 5-year ${ACS_KEY_VINTAGE}`;

export interface ZipQuickStat {
  zip: string;
  city: string;
  county: string;
  population: number | null;
  medianIncome: number | null;
  medianIncomeMoe: number | null;
  medianRent: number | null;
  medianRentMoe: number | null;
  cityTax: string | null;
  propTaxEst: number | null;
  gradRate: number | null;
}

const PLACES = [
  { zip: "48201", city: "Detroit (Downtown)", county: "Wayne" },
  { zip: "48126", city: "Dearborn", county: "Wayne" },
  { zip: "48075", city: "Southfield", county: "Oakland" },
  { zip: "48084", city: "Troy", county: "Oakland" },
  { zip: "48154", city: "Livonia", county: "Wayne" },
  { zip: "48067", city: "Royal Oak", county: "Oakland" },
  { zip: "48103", city: "Ann Arbor", county: "Washtenaw" },
  { zip: "49503", city: "Grand Rapids", county: "Kent" },
  { zip: "49001", city: "Kalamazoo", county: "Kalamazoo" },
  { zip: "48823", city: "East Lansing", county: "Ingham" },
  { zip: "48912", city: "Lansing", county: "Ingham" },
  { zip: "48502", city: "Flint", county: "Genesee" },
  { zip: "48601", city: "Saginaw", county: "Saginaw" },
  { zip: "49684", city: "Traverse City", county: "Grand Traverse" },
  { zip: "49855", city: "Marquette", county: "Marquette" },
  { zip: "48310", city: "Sterling Heights", county: "Macomb" },
  { zip: "48009", city: "Birmingham", county: "Oakland" },
  { zip: "48375", city: "Novi", county: "Oakland" },
  { zip: "48197", city: "Ypsilanti", county: "Washtenaw" },
  { zip: "49508", city: "Wyoming", county: "Kent" },
  { zip: "48060", city: "Port Huron", county: "St. Clair" },
  { zip: "49441", city: "Muskegon", county: "Muskegon" },
  { zip: "49017", city: "Battle Creek", county: "Calhoun" },
  { zip: "49201", city: "Jackson", county: "Jackson" },
  { zip: "49423", city: "Holland", county: "Ottawa" },
  { zip: "48640", city: "Midland", county: "Midland" },
  { zip: "48162", city: "Monroe", county: "Monroe" },
  { zip: "48340", city: "Pontiac", county: "Oakland" },
  { zip: "48706", city: "Bay City", county: "Bay" },
  { zip: "48203", city: "Highland Park", county: "Wayne" },
];

export const ZIP_QUICKSTATS: Record<string, ZipQuickStat> = Object.fromEntries(
  PLACES.map((p) => [
    p.zip,
    { ...p, ...ACS_ZCTA_INDICATORS[p.zip], cityTax: null, propTaxEst: null, gradRate: null },
  ]),
);

/** Median income, or null when the margin of error is too wide to publish it. */
export function reliableMedianIncome(zip: string): number | null {
  const q = ZIP_QUICKSTATS[zip];
  if (!q) return null;
  const r = getReliability(q.medianIncome, q.medianIncomeMoe);
  return r.status === "suppressed" ? null : q.medianIncome;
}
