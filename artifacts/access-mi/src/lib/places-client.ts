/**
 * CDC PLACES API client - ZCTA (ZIP code) level health data
 * Source: CDC, Robert Wood Johnson Foundation, CDC Foundation
 * Dataset: qnzd-25i4 (ZCTA; CDC replaces it in place at each release, see
 * src/config/placesRelease.ts for the current label)
 * No auth required.
 */
import { baselines } from "@/data/cdc-places-county.generated.json";

const PLACES_BASE = "https://data.cdc.gov/resource/qnzd-25i4.json";

export interface PlacesMeasure {
  locationid: string;
  measure: string;
  short_question_text: string;
  category: string;
  data_value: number;
  data_value_type: string;
  totalpopulation: number;
  low_confidence_limit: number;
  high_confidence_limit: number;
  /** BRFSS survey year of the estimate. */
  year?: string;
}

// IMPORTANT: These names must EXACTLY match the API's short_question_text values
export const MEASURE_GROUPS: Record<string, string[]> = {
  "Health Outcomes": [
    "Current Asthma", "High Blood Pressure", "Cancer (non-skin) or Melanoma",
    "COPD", "Coronary Heart Disease", "Arthritis",
    "Diabetes", "Obesity", "Stroke", "Depression",
    "High Cholesterol", "All Teeth Lost",
  ],
  "Prevention": [
    "Annual Checkup", "Dental Visit", "Cholesterol Screening",
    "Mammography", "Colorectal Cancer Screening",
    "High Blood Pressure Medication",
  ],
  "Risk Behaviors": [
    "Binge Drinking", "Current Cigarette Smoking", "Physical Inactivity",
    "Short Sleep Duration",
  ],
  "Disabilities": [
    "Any Disability", "Hearing Disability", "Vision Disability",
    "Cognitive Disability", "Mobility Disability",
    "Self-care Disability", "Independent Living Disability",
  ],
  "Health Status": [
    "General Health",
    "Frequent Mental Distress",
    "Frequent Physical Distress",
  ],
  "Social Needs": [
    "Health Insurance", "Food Stamps", "Food Insecurity",
    "Housing Insecurity", "Utility Services Threat",
    "Transportation Barriers",
  ],
};

export const POPULAR_MEASURES = [
  "Diabetes", "Obesity", "Current Asthma", "Depression",
  "Health Insurance", "Physical Inactivity",
  "Current Cigarette Smoking", "General Health",
];

/**
 * Throws when the request fails (network error or non-OK status), so callers can
 * tell that apart from an empty result, which means CDC returned no measures.
 */
export async function fetchZCTAData(zcta: string): Promise<PlacesMeasure[]> {
  const url = `${PLACES_BASE}?locationid=${encodeURIComponent(zcta)}&$limit=1000`;
  const res = await fetch(url, { mode: "cors", signal: AbortSignal.timeout(10_000) });
  if (!res.ok) throw new Error(`CDC PLACES request failed: ${res.status}`);
  const data = await res.json();
  // A row without a numeric value is missing data, not 0%.
  return data.filter((d: any) => Number.isFinite(parseFloat(d.data_value))).map((d: any) => ({
    locationid: d.locationid,
    measure: d.measure,
    short_question_text: d.short_question_text,
    category: d.category,
    data_value: parseFloat(d.data_value),
    data_value_type: d.data_value_type,
    totalpopulation: parseInt(d.totalpopulation) || 0,
    low_confidence_limit: parseFloat(d.low_confidence_limit) || 0,
    high_confidence_limit: parseFloat(d.high_confidence_limit) || 0,
    year: d.year,
  }));
}

// Both tables are generated: see `baselines` in
// src/data/cdc-places-county.generated.json. Keys are API short_question_text.
// A measure with no computable value has no key, and pages say so.
const BASELINES: Record<string, { year: string; michigan: number | null; us: number | null }> =
  baselines.measures;

const pick = (field: "michigan" | "us"): Record<string, number> =>
  Object.fromEntries(
    Object.entries(BASELINES).flatMap(([name, m]) => {
      const value = m[field];
      return value === null ? [] : [[name, value]];
    }),
  );

/** Modeled by AccessMI from CDC PLACES county estimates. */
export const MI_STATE_AVERAGES: Record<string, number> = pick("michigan");
/** CDC PLACES US estimates. */
export const US_AVERAGES: Record<string, number> = pick("us");

type ZipEstimate = { year?: string } | undefined;

// A baseline is shown only beside ZIP estimates from the same survey year.
// Pass every ZIP row that will sit next to it; absent rows are ignored.
function sameYear(measure: string, rows: ZipEstimate[]) {
  return rows.every((r) => !r || r.year === BASELINES[measure]?.year);
}

export function miAverage(measure: string, ...rows: ZipEstimate[]): number | undefined {
  return sameYear(measure, rows) ? MI_STATE_AVERAGES[measure] : undefined;
}

export function usAverage(measure: string, ...rows: ZipEstimate[]): number | undefined {
  return sameYear(measure, rows) ? US_AVERAGES[measure] : undefined;
}
