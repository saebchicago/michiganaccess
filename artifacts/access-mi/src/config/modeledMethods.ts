/**
 * Plain-language "why is this modeled" notes for the MODELED labels on the ZIP
 * pages. Passed as `method` / `methodHref` to IntegrityBadge.
 */
import { baselines } from "@/data/cdc-places-county.generated.json";
import { PLACES_COUNTY_LABEL } from "@/config/placesRelease";

interface BrfssCheck {
  year: string;
  value: number;
  low: number;
  high: number;
}

const CHECK_LABELS = [
  ["Health Insurance", "uninsured ages 18-64"],
  ["Diabetes", "diabetes"],
  ["Obesity", "obesity"],
] as const;

const checks = baselines.brfss as Record<string, BrfssCheck>;

/** CDC's direct statewide survey estimates, as one sentence fragment. */
export const BRFSS_CHECK_TEXT = CHECK_LABELS.flatMap(([key, label]) => {
  const c = checks[key];
  return c
    ? [`${label} ${c.value.toFixed(1)}% (95% CI ${c.low.toFixed(1)}-${c.high.toFixed(1)})`]
    : [];
}).join(", ");
export const BRFSS_CHECK_YEAR = checks["Diabetes"]?.year;

export const METHODOLOGY_PLACES_HREF = "/methodology#michigan-places-figures";
export const METHODOLOGY_IRS_HREF = "/methodology#michigan-irs-figures";
export const METHODOLOGY_SCORES_HREF = "/methodology#limitations";
export const METHODOLOGY_CITY_RANKER_HREF = "/methodology#city-ranker-score";
export const METHODOLOGY_SDOH_HREF = "/methodology#sdoh-index";

export const MI_BASELINE_METHOD =
  "The Michigan figure for a CDC PLACES measure. It is modeled, not verified, " +
  "because CDC PLACES publishes no Michigan state row: AccessMI averages the " +
  `83 county estimates from the ${PLACES_COUNTY_LABEL}, weighted by adults 18+. ` +
  "Those county estimates are themselves model-based. " +
  `Cross-check, CDC's direct BRFSS ${BRFSS_CHECK_YEAR} survey of Michigan (verified): ${BRFSS_CHECK_TEXT}. ` +
  "Other measures have no cross-check shown here.";

export const ZIP_ESTIMATE_METHOD =
  "ZIP-level health estimates from CDC. They are modeled, not verified counts: " +
  "CDC combines BRFSS survey responses with Census population and American " +
  "Community Survey data in a statistical model (multilevel regression and " +
  "poststratification) to estimate each ZIP Code Tabulation Area. No direct " +
  "survey figure is shown for a ZIP.";

export const HEALTH_SCORE_METHOD =
  "An AccessMI score, not a measurement: 12 CDC PLACES ZIP estimates, each " +
  "scored by its distance from the modeled Michigan figure, then weighted. " +
  "The weights are AccessMI's choice and there is no verified equivalent.";

export const ENVIRONMENT_SCORE_METHOD =
  "An AccessMI proxy score, not a measurement: CDC PLACES ZIP estimates for " +
  "asthma, physical inactivity and short sleep, compared with the modeled " +
  "Michigan figures. There is no verified equivalent.";

export const ECONOMIC_SCORE_METHOD =
  "An AccessMI score, not a measurement: ZIP IRS income and EITC figures and " +
  "median household income compared with Michigan figures. It is withheld while " +
  "any of the Michigan reference figures has no recorded source.";

export const IRS_RATIO_METHOD =
  "AccessMI computes this from IRS SOI Tax Year 2021 ZIP Code Data (file " +
  "21zpallnoagi.csv): the IRS publishes counts and dollar totals, not this rate " +
  "or average. Average AGI is total AGI divided by returns; EITC rate is returns " +
  "with the credit divided by returns; self-employed is returns with " +
  "self-employment tax divided by returns; itemized giving is itemizing returns " +
  "with charitable contributions divided by all returns, and the average gift is " +
  "their total contributions divided by those itemizing returns. Both averages " +
  "are means, which a few very high incomes or large gifts can dominate. The " +
  "IRS rounds return counts to the nearest 10. The Michigan figure is the file's " +
  "statewide row. Returns with negative AGI are left out.";

export const SERVICE_AREA_EITC_METHOD =
  "AccessMI computes this as the unweighted average of the EITC rates of the " +
  "selected ZIPs it has IRS figures for: each ZIP counts the same, however many " +
  "returns it has. Each ZIP rate is returns with the credit divided by all " +
  "returns, from IRS SOI Tax Year 2021 ZIP Code Data (file 21zpallnoagi.csv). " +
  "It is modeled because the IRS publishes counts, not these rates. Returns " +
  "with negative AGI are left out.";

export const IRS_MEAN_NOTE =
  "IRS averages are means, not medians: a few very high incomes or large gifts " +
  "can dominate them.";

/** AccessMI's own cut-off; the IRS documentation states no reliability threshold. */
export const IRS_SMALL_BASE = 1000;
export const IRS_SMALL_BASE_NOTE =
  "Caution, small base: under 1,000 returns, a few large ones can move this " +
  "average a lot. The 1,000 cut-off is AccessMI's choice, not an IRS rule.";

export const COMPOSITE_SCORE_METHOD =
  "An AccessMI blend of the Health (45%), Economic (35%) and Environment (20%) " +
  "scores. The weights are AccessMI's choice and there is no verified equivalent.";

export const MODELED_FIGURES_HREF = "/methodology#modeled-figures";

export const GENERAL_MODELED_METHOD =
  "Why modeled: this figure is estimated or calculated from other data, or " +
  "reported by a source AccessMI could not independently confirm. It is not a direct count.";

export const CIVIC_SCORE_WHY =
  "Why modeled: no agency publishes this score. AccessMI adds points for " +
  "County Health Rankings inputs; the table below lists each rule.";

export const HPSA_ROLLUP_METHOD =
  "Why modeled: HRSA publishes shortage designations by facility and area, " +
  "not a county figure. AccessMI rolls HRSA's designation files up to counties.";

export const CLIFF_METHOD =
  "Why modeled: a benefit cliff is simulated from program rules for a sample " +
  "household, not measured. The simulation is the Atlanta Fed's CLIFF tool.";

export const ALICE_METHOD =
  "Why modeled: the ALICE Threshold is a constructed household budget. " +
  "Households are classified against it; no survey asks whether a household is ALICE.";

export const MICHIGAN_SAVES_METHOD =
  "Why labeled modeled: Michigan Saves reports this about its own program, and " +
  "AccessMI has not independently confirmed it.";

export const BOTTLE_RETURN_METHOD =
  "Why labeled modeled: taken from a news report of state unclaimed-deposit " +
  "figures, not from the state's own publication.";

export const INVASIVE_SPENDING_METHOD =
  "Why labeled modeled: an approximate total across several state and federal " +
  "programs; AccessMI has no single published figure for it.";
