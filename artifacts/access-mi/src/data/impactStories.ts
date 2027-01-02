import { ACS_KEY_VINTAGE, ACS_ZCTA_INDICATORS } from "./acs-key-indicators.generated";
import { PLACES_ZIP_LABEL as PLACES_SOURCE } from "@/config/placesRelease";

/** CDC PLACES crude diabetes prevalence. Copied rather than imported so the
 * statewide ZCTA file stays out of this bundle; acs-key-indicators.test.ts
 * fails if either value drifts from cdc-places-zcta.generated.json. */
const DIABETES: Record<string, number> = { "48204": 22.1, "48236": 9.4 };

const diabetes = (zcta: string) => `${DIABETES[zcta].toFixed(1)}%`;

const income = (zcta: string) => `$${ACS_ZCTA_INDICATORS[zcta].medianIncome!.toLocaleString("en-US")}`;

export interface ImpactStoryStat {
  label: string;
  value: string;
  source: string;
  /** True for model-based estimates, which carry a MODELED label. */
  modeled?: boolean;
}

export interface ImpactStory {
  id: string;
  title: string;
  subtitle: string;
  narrative: string;
  stats: ImpactStoryStat[];
  takeaway: string;
  href: string;
}

export const IMPACT_STORIES: ImpactStory[] = [
  {
    id: "seven-mile-divide",
    title: "The 7-Mile Divide",
    subtitle: "48204 vs 48236 - two ZIPs, 7 miles apart, worlds apart in health outcomes",
    narrative: `ZIP 48204 (west Detroit) and 48236 (Grosse Pointe) sit just 7 miles apart. CDC estimates diabetes prevalence at ${diabetes("48204")} in 48204 and ${diabetes("48236")} in 48236. Median household income is ${income("48204")} in 48204 and ${income("48236")} in 48236. The gap isn't geography - it's infrastructure.`,
    stats: [
      { label: "Diabetes (48204)", value: diabetes("48204"), source: PLACES_SOURCE, modeled: true },
      { label: "Diabetes (48236)", value: diabetes("48236"), source: PLACES_SOURCE, modeled: true },
      {
        label: "Median household income, 48204 vs 48236",
        value: `${income("48204")} vs ${income("48236")}`,
        source: `Census ACS 5-year ${ACS_KEY_VINTAGE}`,
      },
    ],
    takeaway:
      "Health outcomes in Michigan are shaped more by ZIP code than genetic code. Targeted investment in high-need ZIPs can close measurable gaps.",
    href: "/zip/48204?compare=48236",
  },
  {
    id: "fqhc-reach",
    title: "The FQHC Reach Problem",
    subtitle: "Health centers are a core safety net - travel distance to them is not yet measured here",
    narrative:
      "Michigan's federally qualified health centers served 683,234 patients in 2024, according to HRSA's Uniform Data System. Statewide, 5.2% of residents were uninsured in the 2018-2022 Census survey. AccessMI does not yet measure how far residents live from the nearest health center, so it makes no claim about coverage gaps by ZIP.",
    stats: [
      { label: "FQHC patients", value: "683,234", source: "HRSA UDS 2024" },
      { label: "Michigan uninsured", value: "5.2%", source: "Census ACS 5-year 2018-2022, table B27010" },
    ],
    takeaway:
      "Health centers serve patients regardless of insurance or ability to pay. Use Find Care to locate the nearest one.",
    href: "/find-care",
  },
  {
    id: "screening-gap",
    title: "The Screening Gap",
    subtitle: "Trinity Health's funnel reveals the scale of unconnected patients",
    narrative:
      "Trinity Health Michigan screens over 1 million outpatients annually. Of those, 27.4% screen positive for at least one social determinant of health need. But only 11% of positive screens result in a confirmed referral to a community resource, and follow-through to actual service connection drops below 4%. The gap between identification and resolution represents tens of thousands of unmet needs per year.",
    stats: [
      { label: "Annual screens", value: "1M+", source: "Trinity Health published data" },
      { label: "Positive rate", value: "27.4%", source: "Trinity Health published data" },
      { label: "Service connection", value: "<4%", source: "Trinity Health published data" },
    ],
    takeaway:
      "Screening without a closed-loop referral network is identification without resolution. Platforms that connect screening to community resources can dramatically improve that 4% connection rate.",
    href: "/detection-gap",
  },
];
