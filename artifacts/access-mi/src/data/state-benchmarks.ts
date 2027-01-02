/**
 * Michigan statewide benchmark values used across components for comparisons.
 * Single source of truth - update here to affect all comparison displays.
 *
 * Sources:
 *  - foodInsecurityRate: Feeding America, Map the Meal Gap 2024, Michigan state summary
 *    https://map.feedingamerica.org/county/2022/overall/michigan
 *  - primaryCareRatio: County Health Rankings & Roadmaps, 2025 edition (state median)
 *    https://www.countyhealthrankings.org/health-data/michigan
 *  - uninsuredRate: County Health Rankings & Roadmaps, 2025 edition
 *    https://www.countyhealthrankings.org/health-data/michigan
 *  - medianIncome, povertyRate, bachelorRate: Census ACS 5-Year Michigan row,
 *    read from acs-key-indicators.generated.ts (vintage and cells there)
 */
import { ACS_STATE_INDICATORS } from "./acs-key-indicators.generated";

export const MI_STATE_BENCHMARKS = {
  foodInsecurityRate: 13.3, // Feeding America, Map the Meal Gap 2024, Michigan state summary
  primaryCareRatio: 1240,   // patients per PCP, County Health Rankings & Roadmaps 2025 edition
  uninsuredRate: 5,         // percent, County Health Rankings & Roadmaps 2025 edition
  medianIncome: ACS_STATE_INDICATORS.medianIncome!,
  povertyRate: ACS_STATE_INDICATORS.povertyRate!,
  bachelorRate: ACS_STATE_INDICATORS.bachelorRate!,
} as const;
