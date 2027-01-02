/**
 * Cross-Domain County Indicators for all 83 Michigan counties.
 *
 * The Census ACS fields (income, poverty, rent, rent burden, vehicle access,
 * commute) are read from acs-key-indicators.generated.ts; regenerate with
 * scripts/refresh-acs-key-indicators.mjs.
 *
 * High school graduation, unemployment, violent crime and drinking water
 * compliance are withheld (null): the typed figures this file used to carry
 * could not be reproduced from their named sources.
 */
import {
  ACS_COUNTY_INDICATORS,
  ACS_KEY_VINTAGE,
  ACS_STATE_INDICATORS,
  type AcsCountyIndicators,
} from "./acs-key-indicators.generated";

export interface CountyCrossDomain {
  medianIncome: number | null;
  povertyRate: number | null;
  medianRent: number | null;
  rentBurden: number | null;       // % paying >30% income
  vehicleAccess: number | null;    // % households with vehicle
  commuteTime: number | null;      // avg minutes
  hsGradRate: number | null;       // %
  unemploymentRate: number | null;
  violentCrimeRate: number | null; // per 100k, null if unavailable
  drinkingWaterCompliance: number | null; // %
}

const withAcs = (acs: AcsCountyIndicators): CountyCrossDomain => ({
  medianIncome: acs.medianIncome,
  povertyRate: acs.povertyRate,
  medianRent: acs.medianRent,
  rentBurden: acs.rentBurden,
  vehicleAccess: acs.vehicleAccess,
  commuteTime: acs.commuteTime,
  hsGradRate: null,
  unemploymentRate: null,
  violentCrimeRate: null,
  drinkingWaterCompliance: null,
});

/** Michigan figures for comparators (the ACS state row). */
export const MI_STATE_AVERAGES: CountyCrossDomain = withAcs(ACS_STATE_INDICATORS);

export const COUNTY_CROSS_DOMAIN: Record<string, CountyCrossDomain> = Object.fromEntries(
  Object.entries(ACS_COUNTY_INDICATORS).map(([name, acs]) => [name, withAcs(acs)]),
);

/**
 * Look up cross-domain data for a county.
 *
 * WARNING: on an unrecognized name this returns MICHIGAN STATEWIDE AVERAGES,
 * not the county's data and not nulls. The doc comment here previously claimed
 * "null-filled defaults", which was false and made the fallback easy to miss.
 *
 * All 83 counties are present, so this does not fire for a correctly spelled
 * county. It is still reachable via a typo or a false-positive county detection
 * (`detectCounty` substring-matches, so "iron", "lake" and "bay" can match), and
 * a caller that renders the result as county data would be presenting state
 * averages under a county label.
 *
 * Prefer `getCountyCrossDomainStrict` when the value will be shown to a user
 * as a county measurement.
 */
export function getCountyCrossDomain(countyName: string): CountyCrossDomain {
  return COUNTY_CROSS_DOMAIN[countyName] ?? MI_STATE_AVERAGES;
}

/**
 * Strict lookup: returns null when the county is unknown, so callers must
 * decide explicitly rather than silently inheriting statewide averages.
 */
export function getCountyCrossDomainStrict(
  countyName: string,
): CountyCrossDomain | null {
  return COUNTY_CROSS_DOMAIN[countyName] ?? null;
}

/** Display formatting hint for a cross-domain metric. */
export type CrossDomainFormat = "currency" | "percent" | "minutes" | "per100k";

export interface CrossDomainMetricMeta {
  label: string;
  /** Unit suffix rendered after the value (empty for currency, which is prefixed). */
  unit: string;
  /** Named primary source - copied from this file's source header. */
  source: string;
  vintage: string;
  /** true -> a higher value is the better civic outcome. */
  higherIsBetter: boolean;
  format: CrossDomainFormat;
  /** Why no figure is shown; absent when the metric is published. */
  withheld?: string;
}

const WITHHELD =
  "Not available: the figures previously shown could not be reproduced from this source.";

/**
 * Per-metric provenance and display metadata for CountyCrossDomain fields.
 * ACS values are Census tabulations (VERIFIED). A metric with `withheld`
 * set has no value for any county; show it as not available.
 */
export const CROSS_DOMAIN_METRIC_META: Record<keyof CountyCrossDomain, CrossDomainMetricMeta> = {
  medianIncome: {
    label: "Median household income",
    unit: "",
    source: "Census ACS 5-Year",
    vintage: ACS_KEY_VINTAGE,
    higherIsBetter: true,
    format: "currency",
  },
  povertyRate: {
    label: "Poverty rate",
    unit: "%",
    source: "Census ACS 5-Year",
    vintage: ACS_KEY_VINTAGE,
    higherIsBetter: false,
    format: "percent",
  },
  medianRent: {
    label: "Median gross rent",
    unit: "",
    source: "Census ACS 5-Year",
    vintage: ACS_KEY_VINTAGE,
    higherIsBetter: false,
    format: "currency",
  },
  rentBurden: {
    label: "Rent-burdened households",
    unit: "%",
    source: "Census ACS 5-Year",
    vintage: ACS_KEY_VINTAGE,
    higherIsBetter: false,
    format: "percent",
  },
  vehicleAccess: {
    label: "Households with a vehicle",
    unit: "%",
    source: "Census ACS 5-Year",
    vintage: ACS_KEY_VINTAGE,
    higherIsBetter: true,
    format: "percent",
  },
  commuteTime: {
    label: "Average commute",
    unit: " min",
    source: "Census ACS 5-Year",
    vintage: ACS_KEY_VINTAGE,
    higherIsBetter: false,
    format: "minutes",
  },
  hsGradRate: {
    label: "High school graduation",
    unit: "%",
    source: "NCES / MI DOE",
    vintage: "not available",
    withheld: WITHHELD,
    higherIsBetter: true,
    format: "percent",
  },
  unemploymentRate: {
    label: "Unemployment rate",
    unit: "%",
    source: "BLS LAUS",
    vintage: "not available",
    withheld: WITHHELD,
    higherIsBetter: false,
    format: "percent",
  },
  violentCrimeRate: {
    label: "Violent crime",
    unit: " per 100k",
    source: "FBI UCR",
    vintage: "not available",
    withheld: WITHHELD,
    higherIsBetter: false,
    format: "per100k",
  },
  drinkingWaterCompliance: {
    label: "Drinking water compliance",
    unit: "%",
    source: "EPA SDWIS",
    vintage: "not available",
    withheld: WITHHELD,
    higherIsBetter: true,
    format: "percent",
  },
};

/** Format a cross-domain value for display. Null stays null - callers label it honestly. */
export function formatCrossDomainValue(
  value: number | null,
  format: CrossDomainFormat,
): string | null {
  if (value === null) return null;
  if (format === "currency") return `$${value.toLocaleString()}`;
  return value.toLocaleString();
}
