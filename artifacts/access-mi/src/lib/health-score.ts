/**
 * Neighborhood Health Score - composite 0-100 from CDC PLACES data.
 * Higher = healthier community. THIS IS AN ILLUSTRATIVE COMPOSITE.
 */

import { MI_STATE_AVERAGES, miAverage } from "@/lib/places-client";

// Measure names must match CDC PLACES API short_question_text exactly
const SCORE_MEASURES: { measure: string; weight: number; lowerIsBetter: boolean }[] = [
  { measure: "Diabetes", weight: 1.2, lowerIsBetter: true },
  { measure: "Obesity", weight: 1.0, lowerIsBetter: true },
  { measure: "Current Asthma", weight: 0.8, lowerIsBetter: true },
  { measure: "Depression", weight: 1.0, lowerIsBetter: true },
  { measure: "Current Cigarette Smoking", weight: 1.0, lowerIsBetter: true },
  { measure: "Physical Inactivity", weight: 0.8, lowerIsBetter: true },
  { measure: "Health Insurance", weight: 1.2, lowerIsBetter: true },
  { measure: "General Health", weight: 1.0, lowerIsBetter: true },
  { measure: "Annual Checkup", weight: 0.8, lowerIsBetter: false },
  { measure: "Dental Visit", weight: 0.6, lowerIsBetter: false },
  { measure: "Frequent Mental Distress", weight: 1.0, lowerIsBetter: true },
  { measure: "Any Disability", weight: 0.6, lowerIsBetter: true },
];

/** CDC measures behind the Environment score on the ZIP scorecard. */
export const ENVIRONMENT_MEASURES = ["Current Asthma", "Physical Inactivity", "Short Sleep Duration"];
export const HEALTH_MEASURES = SCORE_MEASURES.map((m) => m.measure);

export const SCORE_YEAR_MISMATCH =
  "CDC's ZIP estimates are from a different survey year than AccessMI's Michigan baseline.";

/**
 * A score measures distance from the Michigan baseline, so it is only shown
 * when every ZIP estimate it uses is from the baseline's survey year. Dropping
 * the mismatched measures instead would change what the score is made of.
 */
export function sameBaselineYear(
  rows: { short_question_text: string; year?: string }[],
  measures: string[] = HEALTH_MEASURES,
): boolean {
  return rows.every(
    (r) =>
      !measures.includes(r.short_question_text) ||
      miAverage(r.short_question_text, r) !== undefined,
  );
}

export function computeHealthScore(zipData: Record<string, number>) {
  let totalWeight = 0;
  let weightedScore = 0;
  const strengths: string[] = [];
  const concerns: string[] = [];

  for (const m of SCORE_MEASURES) {
    const val = zipData[m.measure];
    const stateAvg = MI_STATE_AVERAGES[m.measure];
    if (val == null || !stateAvg) continue;

    const ratio = m.lowerIsBetter
      ? (stateAvg - val) / stateAvg
      : (val - stateAvg) / stateAvg;

    const clamped = Math.max(-1, Math.min(1, ratio));
    const measureScore = 50 + clamped * 50;

    weightedScore += measureScore * m.weight;
    totalWeight += m.weight;

    if (measureScore >= 60) strengths.push(m.measure);
    if (measureScore <= 40) concerns.push(m.measure);
  }

  const score = totalWeight > 0 ? Math.round(weightedScore / totalWeight) : 0;
  const tier = getAccessTier(score);
  const color = score >= 80 ? "#22c55e" : score >= 65 ? "#84cc16" : score >= 50 ? "#eab308" : score >= 35 ? "#f97316" : "#ef4444";

  return { score, grade: tier.badge, color, strengths: strengths.slice(0, 3), concerns: concerns.slice(0, 3), tier };
}

export interface AccessTier {
  tier: number;
  label: string;
  badge: string;
  color: string;
  context: string;
  opportunity: string;
}

export function getAccessTier(score: number): AccessTier {
  if (score >= 80) return {
    tier: 1,
    label: "Strong Access",
    badge: "Tier 1 - Strong Access",
    color: "text-emerald-600",
    context: "This score falls in the highest of five fixed score bands.",
    opportunity: "Model community for replication strategies.",
  };
  if (score >= 60) return {
    tier: 2,
    label: "Moderate Access",
    badge: "Tier 2 - Moderate Access",
    color: "text-teal-600",
    context: "This score falls in the second-highest of five fixed score bands.",
    opportunity: "Targeted investments could move this community to Tier 1.",
  };
  if (score >= 40) return {
    tier: 3,
    label: "Limited Access",
    badge: "Tier 3 - Limited Access",
    color: "text-amber-600",
    context: "This ZIP faces notable gaps in healthcare access.",
    opportunity: "Priority area for ambulatory network expansion.",
  };
  if (score >= 20) return {
    tier: 4,
    label: "Priority Access Area",
    badge: "Tier 4 - Priority Access Area",
    color: "text-orange-700",
    context: "This score falls in the second-lowest of five fixed score bands.",
    opportunity: "High-opportunity area for health investment and FQHC expansion.",
  };
  return {
    tier: 5,
    label: "Critical Access Area",
    badge: "Tier 5 - Critical Access Area",
    color: "text-red-700",
    context: "This ZIP faces critical gaps across health, economic, and access dimensions.",
    opportunity: "Highest-priority area for state and federal health equity investment.",
  };
}
