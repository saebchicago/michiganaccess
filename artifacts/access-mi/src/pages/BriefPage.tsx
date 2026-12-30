import { MI_BENCHMARKS, BENCHMARK_SOURCE } from "@/data/michiganBenchmarks";
import { useState, useRef, useEffect, useCallback } from "react";
import PageFeedback from "@/components/shared/PageFeedback";
import CivicDataCallout from "@/components/shared/CivicDataCallout";
import { useSearchParams } from "react-router-dom";
import { usePersonalProfile } from "@/hooks/usePersonalProfile";
import { useTranslation } from "react-i18next";
import {
  useCounty,
  MICHIGAN_COUNTIES,
  type MichiganCounty,
} from "@/contexts/CountyContext";
import {
  COUNTY_PROFILES,
  COUNTY_POPULATION_SOURCE,
} from "@/data/michigan-county-profiles";
import {
  getCountyCrossDomain,
  MI_STATE_AVERAGES,
} from "@/data/cross-domain-indicators";
import {
  ALICE_COUNTY_PROVENANCE,
  getALICEByCounty,
} from "@/data/aliceData";
import { computeCivicScore } from "@/lib/civic-score";
import { getBlsLausForCountyName } from "@/data/bls-laus-county";
import { getHpsaForCountyName } from "@/data/hrsa-hpsa-county";
import { getPlacesForCountyName } from "@/data/cdc-places-county";
import { getAcsBroadbandForCountyName, ACS_BROADBAND_COUNTY_PROVENANCE } from "@/data/acs-broadband-county";
import {
  HUD_CHAS_COUNTY_PROVENANCE,
  getChasForCountyName,
} from "@/data/hud-chas-county";
import {
  ACS_SDOH_COUNTY_PROVENANCE,
  getAcsSdohValue,
} from "@/data/acs-sdoh-county";
import { MDE_COUNTY_PROVENANCE, getMdeValue } from "@/data/mde-county";
import {
  SVI_COUNTY_PROVENANCE,
  getSviOverallPercentile,
} from "@/data/cdc-svi-county";
import {
  getOverdoseForCountyName,
  overdosePeriodLabel,
} from "@/data/nchs-overdose-county";
import { getSaipeValue, saipeVintageLabel } from "@/data/saipe-county";
import countyFacilityRef from "@/data/countyFacilityReference.json";
import { usePageMeta } from "@/hooks/usePageMeta";
import { countyToSlug, slugToCounty } from "@/utils/countyUtils";
import Layout from "@/components/layout/Layout";
import Breadcrumbs from "@/components/layout/Breadcrumbs";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Printer,
  FileDown,
  FileSpreadsheet,
  TrendingUp,
  TrendingDown,
  Minus,
  MapPin,
  FileText,
  Activity,
  Zap,
  AlertTriangle,
  Copy,
  Check,
  ShieldCheck,
} from "lucide-react";
import MetricCluster from "@/components/brief/MetricCluster";
import { BriefStatBlock } from "@/components/brief/BriefStatBlock";
import { CivicInsightGauge } from "@/components/shared/CivicInsightGauge";
import CivicScoreBreakdown from "@/components/shared/CivicScoreBreakdown";
import AskCopilotButton from "@/components/shared/AskCopilotButton";
import ViewModeToggle, {
  type ViewMode,
} from "@/components/shared/ViewModeToggle";
import CHNAViewSection from "@/components/brief/CHNAViewSection";
import UtilityStressSection from "@/components/brief/UtilityStressSection";
import GetToCarePanel from "@/components/brief/GetToCarePanel";
import CountyResourceBridge from "@/components/brief/CountyResourceBridge";
import PartnerCTABar from "@/components/brief/PartnerCTABar";
import { generateBriefPDF } from "@/utils/generateBriefPDF";
import type { BriefStat } from "@/utils/generateBriefPDF";
import { generateBriefCSV } from "@/utils/generateBriefCSV";
import PopulationSparkline from "@/components/county/PopulationSparkline";
import UninsuredSparkline from "@/components/county/UninsuredSparkline";

function getVal(
  hh: { label: string; value: string }[] | undefined,
  search: string,
): string {
  if (!hh) return "-";
  return (
    hh.find((h) => h.label.toLowerCase().includes(search.toLowerCase()))
      ?.value || "-"
  );
}

const trendIcon = (t?: "up" | "down" | "stable") => {
  if (t === "up")
    return <TrendingUp className="h-3.5 w-3.5 text-destructive" />;
  if (t === "down")
    return <TrendingDown className="h-3.5 w-3.5 text-michigan-forest-deep" />;
  return <Minus className="h-3.5 w-3.5 text-muted-foreground" />;
};

function buildUrgentSummary(
  county: string,
  profile: (typeof COUNTY_PROFILES)[string],
): string[] {
  const lines: string[] = [];
  const hh = profile.healthHighlights;
  const uninsuredRaw = getVal(hh, "uninsured");
  const foodRaw = getVal(hh, "food");
  const uninsured = parseFloat(uninsuredRaw);
  const food = parseFloat(foodRaw);

  if (isNaN(uninsured)) {
    lines.push(
      `Health: Uninsured rate data is pending for ${county} County. Check back soon or visit the county page for details.`,
    );
  } else if (uninsured > MI_BENCHMARKS["Uninsured rate"].stateValue) {
    lines.push(
      `Health: ${county} County's uninsured rate (${uninsured}%) is above the state average of ${MI_BENCHMARKS["Uninsured rate"].state} (${BENCHMARK_SOURCE}), signaling gaps in coverage access.`,
    );
  } else {
    lines.push(
      `Health: ${county} County's uninsured rate (${uninsured}%) is at or below the state average of ${MI_BENCHMARKS["Uninsured rate"].state} (${BENCHMARK_SOURCE}), though primary care access varies by community.`,
    );
  }

  if (isNaN(food)) {
    lines.push(
      `Housing & Food: Food insecurity data is pending for ${county} County.`,
    );
  } else if (food > MI_BENCHMARKS["Food insecurity"].stateValue) {
    lines.push(
      `Housing & Food: Food insecurity at ${food}% exceeds the state average of ${MI_BENCHMARKS["Food insecurity"].state} (${BENCHMARK_SOURCE}), compounding chronic health conditions.`,
    );
  } else {
    lines.push(
      `Housing & Food: Food insecurity (${food}%) is at or below the state average of ${MI_BENCHMARKS["Food insecurity"].state} (${BENCHMARK_SOURCE}), though pockets of need persist.`,
    );
  }
  lines.push(
    `Utilities & Environment: Energy burden and outage data are key equity indicators - check the Value & Performance section on the county page for details.`,
  );
  return lines;
}

type TensionTag =
  | "outages_plus_medical_vulnerability"
  | "high_medicaid_plus_rent_burden"
  | "high_crash_plus_low_transit";
interface TensionLine {
  tag: TensionTag;
  text: string;
}

function getCrossSectorTensions(
  county: string,
  profile: (typeof COUNTY_PROFILES)[string],
): TensionLine[] {
  const tensions: TensionLine[] = [];
  const cd = getCountyCrossDomain(county);
  const uninsured = parseFloat(
    getVal(profile.healthHighlights, "uninsured") || "0",
  );
  if (
    uninsured > 7 &&
    cd.rentBurden !== null &&
    cd.rentBurden > MI_STATE_AVERAGES.rentBurden!
  ) {
    tensions.push({
      tag: "high_medicaid_plus_rent_burden",
      text: `A key issue here is that high housing cost burden (${cd.rentBurden}% rent-burdened) overlaps with an elevated uninsured rate (${uninsured}%), meaning residents may struggle to afford both housing and healthcare.`,
    });
  }
  if (
    cd.vehicleAccess !== null &&
    cd.vehicleAccess < MI_STATE_AVERAGES.vehicleAccess! &&
    cd.commuteTime !== null &&
    cd.commuteTime > MI_STATE_AVERAGES.commuteTime!
  ) {
    tensions.push({
      tag: "high_crash_plus_low_transit",
      text: `Lower vehicle access (${cd.vehicleAccess}% of households) combined with longer commute times (${cd.commuteTime} min) suggests transportation gaps that may limit access to jobs, healthcare, and services.`,
    });
  }
  if (
    cd.povertyRate !== null &&
    cd.povertyRate > 18 &&
    cd.drinkingWaterCompliance !== null &&
    cd.drinkingWaterCompliance < 90
  ) {
    tensions.push({
      tag: "outages_plus_medical_vulnerability",
      text: `High poverty (${cd.povertyRate}%) paired with drinking water compliance concerns (${cd.drinkingWaterCompliance}%) means vulnerable residents may face compounding environmental and economic stress.`,
    });
  }
  return tensions.slice(0, 2);
}

export default function BriefPage() {
  const { t } = useTranslation();
  const { county, setCounty } = useCounty();
  const [searchParams] = useSearchParams();
  const printRef = useRef<HTMLDivElement>(null);
  const { profile: personalProfile } = usePersonalProfile();
  const [viewMode, setViewMode] = useState<ViewMode>("standard");
  const [copied, setCopied] = useState(false);
  const [pdfLoading, setPdfLoading] = useState(false);

  // Support ?county=Wayne from "Try it now" links and ?county=wayne, the
  // slug form the sitemap, citations and county help pages use.
  const rawParamCounty = searchParams.get("county");
  const paramCounty: MichiganCounty | null = rawParamCounty
    ? MICHIGAN_COUNTIES.includes(rawParamCounty as MichiganCounty)
      ? (rawParamCounty as MichiganCounty)
      : slugToCounty(rawParamCounty)
    : null;
  useEffect(() => {
    if (paramCounty && paramCounty !== county) {
      setCounty(paramCounty);
    }
  }, [searchParams]); // eslint-disable-line react-hooks/exhaustive-deps

  usePageMeta({
    title: county
      ? `${county} County Brief - Access Michigan`
      : "County Brief - Access Michigan",
    description: county
      ? `Civic snapshot for ${county} County, Michigan - key health, economic, and access metrics at a glance.`
      : "Generate a quick civic brief for any Michigan county.",
    // Self-referencing canonical for the 83 /brief?county=<slug> sitemap URLs;
    // matches the raw HTML prerender-meta.mjs writes for them.
    path: paramCounty ? `/brief?county=${countyToSlug(paramCounty)}` : "/brief",
  });

  const profile = county ? COUNTY_PROFILES[county] : null;
  const score = county ? computeCivicScore(county) : null;
  const urgentLines =
    county && profile ? buildUrgentSummary(county, profile) : [];
  const tensions =
    county && profile ? getCrossSectorTensions(county, profile) : [];

  const profileEmphasis: string[] = [];
  if (
    personalProfile.mobility === "no_car" ||
    personalProfile.mobility === "limited"
  ) {
    if (tensions.some((t) => t.tag === "high_crash_plus_low_transit")) {
      profileEmphasis.push(
        "Based on your profile, transportation access may be especially relevant to you in this area.",
      );
    }
  }
  if (
    personalProfile.housingStatus === "at_risk" ||
    personalProfile.housingStatus === "homeless"
  ) {
    if (tensions.some((t) => t.tag === "high_medicaid_plus_rent_burden")) {
      profileEmphasis.push(
        "Based on your profile, housing cost burden and coverage gaps may directly affect you here.",
      );
    }
  }

  const copilotContext =
    county && profile
      ? `County Brief for ${county} County, Michigan. Population: ${profile.population}. Type: ${profile.countyType}. Cities: ${profile.majorCities.join(", ")}. Uninsured: ${getVal(profile.healthHighlights, "uninsured")}. Food insecurity: ${getVal(profile.healthHighlights, "food")}. Civic Score: ${score}/100.`
      : "";

  const aliceData = county ? getALICEByCounty(county) : null;
  const facilityCount =
    county != null
      ? ((countyFacilityRef.counts as Record<string, number>)[county] ?? null)
      : null;
  const facilityBreakdown =
    county != null
      ? ((
          countyFacilityRef.breakdown as Record<
            string,
            { hospital: number; fqhc: number }
          >
        )[county] ?? null)
      : null;
  const facilityFetched = new Date(
    countyFacilityRef.provenance.fetched_at,
  ).toLocaleDateString("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
  const retrievedDate = new Date().toLocaleDateString("en-US", {
    year: "numeric",
    month: "long",
    day: "numeric",
  });
  const countySlug = county ? countyToSlug(county) : "";
  const citeText = county
    ? `AccessMI (independent civic data project). ${county} County Brief. Data vintages as listed per statistic. accessmi.org/brief?county=${countySlug}. Retrieved ${retrievedDate}.`
    : "";

  const briefStats: BriefStat[] =
    county && profile
      ? [
          {
            label: "Population",
            value: profile.population.toLocaleString(),
            badge: "VERIFIED",
            source: "Census Bureau PEP",
            vintage: "Vintage 2024",
          },
          {
            label: "Health Facilities",
            value:
              facilityCount === 0
                ? "0 (verified zero)"
                : facilityCount != null
                  ? String(facilityCount)
                  : "no data",
            badge: facilityCount != null ? "VERIFIED" : "no data",
            source: "CMS + HRSA",
            vintage: facilityFetched,
          },
          {
            // Split of the same CMS + HRSA extract, so "how many facilities"
            // resolves into what kind. Both zeros are real findings.
            label: "Hospitals / Health Center Sites",
            value: facilityBreakdown
              ? `${facilityBreakdown.hospital} / ${facilityBreakdown.fqhc}`
              : "no data",
            badge: facilityBreakdown ? "VERIFIED" : "no data",
            source: "CMS Hospital General Information + HRSA site file",
            vintage: facilityFetched,
          },
          (() => {
            const val = getVal(profile.healthHighlights, "uninsured");
            return {
              label: "Uninsured Rate",
              value: val,
              badge: val !== "-" ? "VERIFIED" : "no data",
              source: "County Health Rankings",
              vintage: "2025 edition",
            };
          })(),
          (() => {
            const val = getVal(profile.healthHighlights, "primary care");
            return {
              label: "Primary Care Ratio",
              value: val,
              badge: val !== "-" ? "VERIFIED" : "no data",
              source: "County Health Rankings",
              vintage: "2025 edition",
            };
          })(),
          (() => {
            const val = getVal(profile.healthHighlights, "food");
            return {
              label: "Food Insecurity",
              value: val,
              badge: val !== "-" ? "VERIFIED" : "no data",
              source: "County Health Rankings",
              vintage: "2025 edition",
            };
          })(),
          {
            // The below-threshold share is a classification against a
            // constructed Household Survival Budget, not a published count -
            // aliceData.ts labels every row MODELED. This block claimed
            // VERIFIED and a "2025 (2023 data)" vintage the payload stopped
            // shipping when the official 2026 sheet landed.
            label: "ALICE Economic Hardship",
            value: aliceData ? `${aliceData.combinedHardshipPct}%` : "no data",
            badge: aliceData ? "MODELED" : "no data",
            source: "United For ALICE Michigan Data Sheet",
            vintage: aliceData
              ? `${ALICE_COUNTY_PROVENANCE.report_year} report (${aliceData.year} data)`
              : "no data",
          },
          {
            label: "Civic Insight Score",
            value: score != null ? `${score}/100` : "no data",
            badge: "MODELED",
            source: "AccessMI derived",
            vintage: "Computed from verified inputs",
          },
          (() => {
            const bls = getBlsLausForCountyName(county);
            const hasVal =
              bls?.status === "populated" && bls.unemploymentRate !== null;
            return {
              label: `Unemployment Rate${bls?.preliminary ? " (Prelim.)" : ""}`,
              value: hasVal ? `${bls!.unemploymentRate}%` : "no data",
              badge: hasVal ? "VERIFIED" : "no data",
              source: "BLS Local Area Unemployment Statistics",
              vintage: bls?.latestPeriod ?? "no data",
            };
          })(),
          (() => {
            const hpsa = getHpsaForCountyName(county);
            const pc = hpsa?.disciplines?.primaryCare;
            const hasVal = pc && pc.designatedHpsas > 0;
            return {
              label: "Primary Care Shortage (FTE needed)",
              value: hasVal ? pc!.shortageFte.toFixed(1) : "no data",
              badge: hasVal ? "MODELED" : "no data",
              source: "HRSA HPSA Primary Care (Jun 2026)",
              vintage: "2026",
            };
          })(),
          (() => {
            const places = getPlacesForCountyName(county);
            const diabetes = places?.measures?.diabetes?.crudePrevalence;
            return {
              label: "Diabetes Prevalence (adults 18+)",
              value: diabetes != null ? `${diabetes}%` : "no data",
              badge: diabetes != null ? "MODELED" : "no data",
              source: "CDC PLACES 2025 (BRFSS MRP)",
              vintage: "2023",
            };
          })(),
          (() => {
            const bb = getAcsBroadbandForCountyName(county);
            const hasVal =
              bb?.status === "populated" &&
              bb.broadbandSubscriptionRate !== null;
            return {
              label: "Broadband Subscription Rate",
              value: hasVal
                ? `${bb!.broadbandSubscriptionRate!.toFixed(1)}%`
                : "no data",
              badge: hasVal ? "VERIFIED" : "no data",
              source: `ACS 5-year ${ACS_BROADBAND_COUNTY_PROVENANCE.vintage_window} (B28002)`,
              vintage: ACS_BROADBAND_COUNTY_PROVENANCE.vintage_window,
            };
          })(),
          (() => {
            const chas = getChasForCountyName(county);
            const hasVal =
              chas?.status === "populated" && chas.costBurdened30Pct !== null;
            return {
              label: "Cost-Burdened Households (>30%)",
              value: hasVal ? `${chas!.costBurdened30Pct!.toFixed(1)}%` : "no data",
              badge: hasVal ? "VERIFIED" : "no data",
              source: "HUD CHAS (Table 8)",
              vintage: HUD_CHAS_COUNTY_PROVENANCE.vintage_window ?? "pending first pull",
            };
          })(),
          (() => {
            const val = getAcsSdohValue(county, "noVehicleHouseholdsPct");
            return {
              label: "Households With No Vehicle",
              value: val !== null ? `${val.toFixed(1)}%` : "no data",
              badge: val !== null ? "VERIFIED" : "no data",
              source: "ACS 5-Year (B08201)",
              vintage: ACS_SDOH_COUNTY_PROVENANCE.vintage_window,
            };
          })(),
          (() => {
            const val = getMdeValue(county, "chronicAbsenteeismPct");
            return {
              label: "Chronic Absenteeism (K-12)",
              value: val !== null ? `${val.toFixed(1)}%` : "no data",
              badge: val !== null ? "VERIFIED" : "no data",
              source: "MDE / CEPI, MI School Data",
              vintage: MDE_COUNTY_PROVENANCE.school_year ?? "awaiting first county export",
            };
          })(),
          // Census SAIPE: published county income and poverty, replacing the
          // ad hoc economic stand-ins these rows used to lean on. SAIPE is a
          // keyless flat file, so it populates without CENSUS_API_KEY.
          // Labeled MODELED, not VERIFIED: SAIPE is Census's own small-area
          // statistical model (its provenance notes say so explicitly), the
          // same standing as CDC/ATSDR SVI's ACS-derived inputs elsewhere on
          // this page, which also render MODELED.
          (() => {
            const val = getSaipeValue(county, "medianHouseholdIncome");
            return {
              label: "Median Household Income",
              value: val !== null ? `$${val.toLocaleString()}` : "no data",
              badge: (val !== null ? "MODELED" : "no data") as BriefStat["badge"],
              source: "Census Bureau SAIPE (state and county)",
              vintage: val !== null ? `${saipeVintageLabel()} (model-based estimate, 90% CI published)` : saipeVintageLabel(),
            };
          })(),
          (() => {
            const val = getSaipeValue(county, "povertyPct");
            return {
              label: "Poverty Rate (all ages)",
              value: val !== null ? `${val.toFixed(1)}%` : "no data",
              badge: (val !== null ? "MODELED" : "no data") as BriefStat["badge"],
              source: "Census Bureau SAIPE (state and county)",
              vintage: val !== null ? `${saipeVintageLabel()} (model-based estimate, 90% CI published)` : saipeVintageLabel(),
            };
          })(),
          (() => {
            const val = getSaipeValue(county, "childPovertyPct");
            return {
              label: "Child Poverty Rate (under 18)",
              value: val !== null ? `${val.toFixed(1)}%` : "no data",
              badge: (val !== null ? "MODELED" : "no data") as BriefStat["badge"],
              source: "Census Bureau SAIPE (state and county)",
              vintage: val !== null ? `${saipeVintageLabel()} (model-based estimate, 90% CI published)` : saipeVintageLabel(),
            };
          })(),
          // SVI and provisional overdose counts are omitted only while an
          // ingest is genuinely pending - an empty "no data" row for all 83
          // counties reads as a platform defect, not as pending ingest.
          ...(((): BriefStat[] => {
            const pct = getSviOverallPercentile(county);
            if (pct === null) return [];
            return [
              {
                label: "Social Vulnerability (US percentile)",
                value: `${pct.toFixed(0)}th`,
                badge: "MODELED",
                source: "CDC/ATSDR SVI county rankings",
                vintage: `SVI ${SVI_COUNTY_PROVENANCE.svi_year}`,
              },
            ];
          })()),
          ...(((): BriefStat[] => {
            const od = getOverdoseForCountyName(county);
            if (!od || od.status === "pending-ci") return [];
            const value =
              od.status === "populated" && od.provisionalDeaths12mo !== null
                ? od.provisionalDeaths12mo.toLocaleString()
                : "fewer than 10 - withheld by NCHS";
            return [
              {
                label: "Drug Overdose Deaths (provisional, 12-mo)",
                value,
                badge: "VERIFIED" as const,
                source: "CDC / NCHS Vital Statistics Rapid Release",
                vintage: overdosePeriodLabel() ?? "latest",
              },
            ];
          })()),
        ]
      : [];

  const handleDownloadPDF = useCallback(async () => {
    if (!county || !profile || score === null) return;
    setPdfLoading(true);
    try {
      await generateBriefPDF({
        countyName: county,
        countySlug,
        stats: briefStats,
        citeText,
        retrievedDate,
      });
    } finally {
      setPdfLoading(false);
    }
  }, [county, profile, score, briefStats, citeText, countySlug, retrievedDate]);

  const handleDownloadCSV = useCallback(() => {
    if (!county || !profile || score === null) return;
    generateBriefCSV({
      countyName: county,
      countySlug,
      stats: briefStats,
      citeText,
      retrievedDate,
    });
  }, [county, profile, score, briefStats, citeText, countySlug, retrievedDate]);

  const handleCopy = useCallback(() => {
    if (!citeText) return;
    navigator.clipboard.writeText(citeText).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });
  }, [citeText]);

  return (
    <Layout>
      <section className="bg-gradient-to-b from-primary/5 to-background py-12 lg:py-16">
        <div className="container max-w-3xl text-center">
          <Breadcrumbs items={[{ label: "County Brief" }]} />
          <Badge variant="secondary" className="mb-3">
            Beta
          </Badge>
          <h1 className="text-2xl font-bold text-foreground lg:text-4xl mb-2">
            {county
              ? `${county} County, at a glance.`
              : "Your county, at a glance."}
          </h1>
          <p className="text-muted-foreground max-w-xl mx-auto">
            Health, economy, and access - one snapshot.
          </p>
        </div>
      </section>

      <div className="container max-w-3xl py-10 space-y-8 print:py-4">
        {/* County picker + view mode toggle */}
        <div className="flex flex-col sm:flex-row items-center gap-3 justify-between">
          <div className="flex items-center gap-3">
            <label className="text-sm font-medium text-foreground flex items-center gap-1.5">
              <MapPin className="h-4 w-4 text-primary" />
              Select a county:
            </label>
            <Select
              value={county ?? ""}
              onValueChange={(v) => setCounty(v as MichiganCounty)}
            >
              <SelectTrigger className="w-full sm:w-64">
                <SelectValue placeholder="Choose a county…" />
              </SelectTrigger>
              <SelectContent>
                {MICHIGAN_COUNTIES.map((c) => (
                  <SelectItem key={c} value={c}>
                    {c}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <ViewModeToggle value={viewMode} onChange={setViewMode} />
        </div>

        {county && profile && score !== null && (
          <div ref={printRef} className="space-y-6">
            {/* Print-only header */}
            <div className="hidden print-header print:block text-center border-b border-border pb-3 mb-4">
              <p className="text-lg font-bold">
                AccessMI - {county} County Brief
              </p>
              <p className="text-xs text-muted-foreground">
                Generated {retrievedDate} · accessmi.org/brief?county=
                {countySlug}
              </p>
              <p className="text-[10px] text-muted-foreground mt-0.5">
                AccessMI is an independent civic data and education project. Not
                affiliated with the State of Michigan or any government agency.
              </p>
            </div>
            {/* Score card */}
            <Card>
              <CardContent className="py-6 flex flex-col sm:flex-row items-center gap-6">
                <CivicInsightGauge
                  score={score}
                  color="hsl(var(--primary))"
                  showClassification
                />
                <div className="flex-1 text-center sm:text-left">
                  <h2 className="text-xl font-bold text-foreground">
                    {county} County
                  </h2>
                  <p className="text-sm text-muted-foreground mt-1">
                    Civic Insight Score:{" "}
                    <strong className="text-foreground">{score}/100</strong>
                  </p>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    Population: {profile.population.toLocaleString()} · Type:{" "}
                    {profile.countyType}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    Major cities: {profile.majorCities.join(", ")}
                  </p>
                </div>
                <div className="flex gap-2 print:hidden">
                  <Button
                    size="sm"
                    className="gap-1.5"
                    onClick={handleDownloadPDF}
                    disabled={pdfLoading}
                  >
                    <FileDown className="h-3.5 w-3.5" />
                    {pdfLoading ? "Generating…" : "Download PDF"}
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    className="gap-1.5"
                    onClick={handleDownloadCSV}
                  >
                    <FileSpreadsheet className="h-3.5 w-3.5" />
                    Download CSV
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    className="gap-1.5"
                    onClick={() => window.print()}
                  >
                    <Printer className="h-3.5 w-3.5" /> Print
                  </Button>
                </div>
              </CardContent>
            </Card>

            {/* CHNA / VBC View */}
            {viewMode === "chna" && <CHNAViewSection county={county} />}

            {/* Standard view sections */}
            {viewMode === "standard" && (
              <>
                {/* Cross-sector tensions */}
                {tensions.length > 0 && (
                  <Card className="border-destructive/20 bg-destructive/5 dark:bg-destructive/10">
                    <CardContent className="py-5">
                      <h3 className="text-sm font-bold text-foreground flex items-center gap-1.5 mb-3">
                        <AlertTriangle className="h-4 w-4 text-destructive" />
                        Cross-Sector Tensions
                      </h3>
                      <ul className="space-y-2">
                        {tensions.map((t) => (
                          <li
                            key={t.tag}
                            className="text-sm text-foreground/90 leading-relaxed"
                          >
                            {t.text}
                          </li>
                        ))}
                      </ul>
                      <p className="text-[10px] text-muted-foreground mt-2">
                        Rule-based flags from existing indicators - prompts for
                        attention, not causal analyses.{" "}
                        <a
                          href="/methodology"
                          className="text-primary hover:underline"
                        >
                          See methodology
                        </a>
                        .
                      </p>
                    </CardContent>
                  </Card>
                )}

                {/* Profile-based emphasis */}
                {profileEmphasis.length > 0 && (
                  <Card className="border-primary/20 bg-primary/5">
                    <CardContent className="py-4">
                      <p className="text-xs font-medium text-primary mb-1">
                        Based on your My Settings profile:
                      </p>
                      {profileEmphasis.map((line, i) => (
                        <p
                          key={i}
                          className="text-sm text-foreground/80 leading-relaxed"
                        >
                          {line}
                        </p>
                      ))}
                    </CardContent>
                  </Card>
                )}

                {/* What's Most Urgent */}
                <Card className="border-amber-500/30 bg-amber-50/50 dark:bg-amber-950/20">
                  <CardContent className="py-5">
                    <h3 className="text-sm font-bold text-foreground flex items-center gap-1.5 mb-3">
                      <AlertTriangle className="h-4 w-4 text-amber-600" />
                      What's Most Urgent in {county} County
                    </h3>
                    <ol className="space-y-2">
                      {urgentLines.map((line, i) => (
                        <li
                          key={i}
                          className="text-sm text-foreground/90 leading-relaxed pl-5 relative"
                        >
                          <span className="absolute left-0 top-0 text-xs font-bold text-amber-600">
                            {i + 1}.
                          </span>
                          {line}
                        </li>
                      ))}
                    </ol>
                  </CardContent>
                </Card>

                {/* VBC & Systems */}
                <Card className="border-primary/20">
                  <CardContent className="py-5">
                    <h3 className="text-sm font-bold text-foreground flex items-center gap-1.5 mb-3">
                      <Activity className="h-4 w-4 text-primary" />
                      For Value-Based Care & Health Systems
                    </h3>
                    <ul className="space-y-1.5 text-sm text-muted-foreground">
                      <li className="flex gap-2">
                        •{" "}
                        <span>
                          Social risk factors: food insecurity at{" "}
                          <strong className="text-foreground">
                            {getVal(profile.healthHighlights, "food")}
                          </strong>
                          , uninsured at{" "}
                          <strong className="text-foreground">
                            {getVal(profile.healthHighlights, "uninsured")}
                          </strong>
                        </span>
                      </li>
                      <li className="flex gap-2">
                        •{" "}
                        <span>
                          Primary care access ratio:{" "}
                          <strong className="text-foreground">
                            {getVal(profile.healthHighlights, "primary care") ||
                              "See county page"}
                          </strong>{" "}
                          - critical for VBC program design
                        </span>
                      </li>
                      <li className="flex gap-2">
                        •{" "}
                        <span>
                          ED reliance proxy: preventable hospital stays data
                          available on county page's Value & Performance section
                        </span>
                      </li>
                      <li className="flex gap-2">
                        •{" "}
                        <span>
                          Use for CHNAs, community benefit reporting, and VBC
                          network adequacy assessments
                        </span>
                      </li>
                    </ul>
                  </CardContent>
                </Card>

                {/* Utilities & Infrastructure */}
                <Card className="border-amber-500/20">
                  <CardContent className="py-5">
                    <h3 className="text-sm font-bold text-foreground flex items-center gap-1.5 mb-3">
                      <Zap className="h-4 w-4 text-amber-600" />
                      For Utilities & Infrastructure
                    </h3>
                    <ul className="space-y-1.5 text-sm text-muted-foreground">
                      <li className="flex gap-2">
                        •{" "}
                        <span>
                          Outage data (SAIDI/SAIFI) and energy burden metrics
                          available on the county Value & Performance page
                        </span>
                      </li>
                      <li className="flex gap-2">
                        •{" "}
                        <span>
                          Energy assistance uptake and weatherization
                          eligibility: see{" "}
                          <a
                            href="/financial-help"
                            className="text-primary hover:underline"
                          >
                            Financial Help
                          </a>
                        </span>
                      </li>
                      <li className="flex gap-2">
                        •{" "}
                        <span>
                          Environmental indicators: air quality, drinking water
                          violations, EJ Screen index on{" "}
                          <a
                            href="/environment"
                            className="text-primary hover:underline"
                          >
                            Environment page
                          </a>
                        </span>
                      </li>
                      <li className="flex gap-2">
                        •{" "}
                        <span>
                          Transportation gaps and crash burden: see{" "}
                          <a
                            href="/transportation"
                            className="text-primary hover:underline"
                          >
                            Transportation page
                          </a>
                        </span>
                      </li>
                    </ul>
                  </CardContent>
                </Card>
              </>
            )}

            {/* Shortage -> real local programs */}
            <CountyResourceBridge county={county} />

            {/* Utility Customer Stress - shown in both views */}
            <UtilityStressSection county={county} />


            {/* Get to Care panel */}
            <GetToCarePanel
              county={county}
              zip={personalProfile.primaryZip}
              coverageType={personalProfile.coverageType}
            />

            {/* Score breakdown */}
            <CivicScoreBreakdown countyName={county} compositeScore={score} />

            {/* Key Indicator Cluster - CSS mini-bars */}
            <MetricCluster county={county} />

            {/* Citation-grade stat blocks */}
            <div>
              <h3 className="text-sm font-semibold text-foreground mb-3">
                Key Indicators - sourced, labeled, citable
              </h3>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {briefStats.map((stat) => (
                  <BriefStatBlock
                    key={stat.label}
                    label={stat.label}
                    value={stat.value === "no data" ? null : stat.value}
                    badge={stat.badge}
                    source={stat.source}
                    vintage={stat.vintage}
                    nullNote={
                      stat.badge === "no data"
                        ? "No data available for this county"
                        : undefined
                    }
                  />
                ))}
              </div>
              <p className="text-[10px] text-muted-foreground mt-2">
                Population source:{" "}
                <span className="font-medium">{COUNTY_POPULATION_SOURCE}</span>
              </p>
            </div>

            {/* Trend Lines */}
            <div className="rounded-lg border border-border bg-muted/20 p-4 space-y-4">
              <h3 className="text-sm font-semibold text-foreground">
                Trend Lines - vintage series, zero interpolation
              </h3>
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="bg-background rounded-lg border border-border p-3">
                  <PopulationSparkline county={county} />
                </div>
                <div className="bg-background rounded-lg border border-border p-3">
                  <p className="text-[11px] font-medium text-muted-foreground mb-2">
                    Uninsured Rate - Vintage Comparison
                  </p>
                  <UninsuredSparkline county={county} />
                </div>
              </div>
              <p className="text-[10px] text-muted-foreground">
                PEP: Census Bureau annual estimates, no interpolation. ACS:
                non-overlapping 5-year windows only (2014–2018 vs. 2019–2023).
              </p>
            </div>

            {/* Cite this page */}
            <div className="rounded-lg border border-border bg-muted/30 p-4">
              <h3 className="text-xs font-semibold text-foreground flex items-center gap-1.5 mb-2">
                <FileText className="h-3.5 w-3.5 text-primary" />
                Cite this page
              </h3>
              <pre className="text-[11px] text-foreground/80 whitespace-pre-wrap font-mono leading-relaxed bg-background rounded border border-border px-3 py-2">
                {citeText}
              </pre>
              <Button
                variant="outline"
                size="sm"
                className="mt-2 gap-1.5 text-[11px]"
                onClick={handleCopy}
              >
                {copied ? (
                  <Check className="h-3 w-3 text-michigan-forest-deep" />
                ) : (
                  <Copy className="h-3 w-3" />
                )}
                {copied ? "Copied!" : "Copy citation"}
              </Button>
            </div>

            {/* Partner CTA */}
            <PartnerCTABar context="brief" />

            {/* Ask Copilot */}
            <div className="print:hidden">
              <AskCopilotButton
                context={copilotContext}
                label={`Ask Access Michigan about ${county} County`}
              />
            </div>

            {/* Civic data callout */}
            <div className="print:hidden">
              <CivicDataCallout />
            </div>

            {/* Independence + methodology footer  -  always visible, screen and print */}
            <div className="rounded-lg border border-border bg-muted/20 px-4 py-3 flex items-start gap-2">
              <ShieldCheck
                className="h-3.5 w-3.5 text-michigan-forest-deep mt-0.5 shrink-0"
                aria-hidden="true"
              />
              <p className="text-[11px] text-muted-foreground leading-relaxed">
                AccessMI is an independent civic data and education project. It
                is not affiliated with the State of Michigan or any government
                agency. Data is for informational purposes only.{" "}
                <a href="/methodology" className="text-primary hover:underline">
                  Full methodology →
                </a>
              </p>
            </div>

            {/* Print button + Feedback */}
            <div className="flex items-center justify-end print:hidden">
              <Button
                variant="outline"
                size="sm"
                data-track="Export PDF"
                onClick={() => window.print()}
                className="gap-1.5"
              >
                <Printer className="h-4 w-4" /> Print / Save as PDF
              </Button>
            </div>
            <PageFeedback />
          </div>
        )}

        {county && !profile && (
          <Card>
            <CardContent className="py-8 text-center text-muted-foreground">
              <p>
                Profile data is not yet available for {county} County. We're
                adding more counties regularly.
              </p>
            </CardContent>
          </Card>
        )}

        {!county && (
          <Card>
            <CardContent className="py-8 text-center text-muted-foreground">
              <p>Select a county above to generate your brief.</p>
            </CardContent>
          </Card>
        )}
      </div>
    </Layout>
  );
}
