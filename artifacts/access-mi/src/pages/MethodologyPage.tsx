import { GENERAL_MODELED_METHOD, CIVIC_SCORE_WHY, HPSA_ROLLUP_METHOD, CLIFF_METHOD, ALICE_METHOD, MICHIGAN_SAVES_METHOD, BOTTLE_RETURN_METHOD, INVASIVE_SPENDING_METHOD } from "@/config/modeledMethods";
import { ACS_KEY_VINTAGE } from "@/data/acs-key-indicators.generated";
import { useEffect } from "react";
import { BRFSS_CHECK_TEXT, BRFSS_CHECK_YEAR, IRS_RATIO_METHOD } from "@/config/modeledMethods";
import { PLACES_COUNTY_VINTAGE } from "@/config/placesRelease";
import { IRS_SOI_URL, IRS_SOI_VINTAGE } from "@/data/irs-zip-income";
import { motion } from "framer-motion";
import { Link, useLocation } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { usePageMeta } from "@/hooks/usePageMeta";
import Layout from "@/components/layout/Layout";
import Breadcrumbs from "@/components/layout/Breadcrumbs";
import { Card, CardContent } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import {
  Database,
  Shield,
  Users,
  Accessibility,
  Languages,
  Globe,
  Eye,
  ArrowRight,
  BarChart3,
  Heart,
  CheckCircle2,
  Info,
  Layers,
  Monitor,
  Phone,
  Printer,
  FileText,
  Scale,
} from "lucide-react";
import {
  DataClassification,
  DataClassificationLegend,
} from "@/components/shared/DataClassification";
import DataFreshnessDashboard from "@/components/shared/DataFreshnessDashboard";
import { SourcesRegistry } from "@/components/SourcesRegistry";

const fade = {
  hidden: { opacity: 0, y: 20 },
  visible: (i: number) => ({
    opacity: 1,
    y: 0,
    transition: { delay: i * 0.08, duration: 0.5 },
  }),
};

const flowSteps = [
  {
    icon: Database,
    titleKey: "publicDataSources",
    color: "bg-primary/10 text-primary",
    items: [
      "Federal: CMS, CDC PLACES, HRSA, Census, DOE, USGS, AirNow, BTS (GATIS)",
      "State: MI DHHS, MPSC, EGLE, Budget Office",
      "Local: Counties, transit authorities, MI 211",
    ],
  },
  {
    icon: Shield,
    titleKey: "qualityAssurance",
    color: "bg-michigan-forest/10 text-michigan-forest-deep",
    items: [
      "Automated validation checks",
      "Cross-source verification",
      "Freshness indicators on every metric",
    ],
  },
  {
    icon: Users,
    titleKey: "userCentered",
    color: "bg-michigan-teal/10 text-michigan-teal-deep",
    items: [
      "Plain language (8th-grade level)",
      "Mobile-first responsive design",
      "WCAG 2.1 AA accessibility",
      "Persistent crisis resources",
    ],
  },
  {
    icon: Heart,
    titleKey: "communityOutcomes",
    color: "bg-michigan-coral/10 text-michigan-coral-deep",
    items: [
      "Reduced barriers to care",
      "Informed civic participation",
      "Better resource allocation from public data",
    ],
  },
];

const equityPrinciples = [
  {
    icon: Accessibility,
    title: "Universal Design From Lived Experience",
    desc: "Every feature tested through personas representing uninsured individuals, limited English proficiency, cognitive disabilities, low digital literacy, and rural isolation.",
    example:
      "Safety-net clinics surfaced first in search results, not buried beneath others.",
  },
  {
    icon: Scale,
    title: "Dignity in Information Architecture",
    desc: "No shaming language. Financial assistance presented as a normal pathway, not an exception.",
    example:
      '"Sliding scale based on income" - not "free care" or "charity care."',
  },
  {
    icon: Eye,
    title: "Progressive Disclosure for Cognitive Accessibility",
    desc: "Complex data starts simple; users choose depth. No information overload.",
    example:
      "Find-care opens with one search box; on a phone, filters sit in a panel you open when you want them.",
  },
  {
    icon: Layers,
    title: "Multi-Modal Access",
    desc: "Visual (maps, charts), textual (summaries), actionable (phone numbers, directions).",
    example:
      "Download options for screen readers, print-optimized resource pages.",
  },
];

const EVIDENCE_ACT_NAME = "Foundations for Evidence-Based Policymaking Act"; // check-copy-ok: official US federal law name

export default function MethodologyPage() {
  // Client-side navigation does not scroll to a #section on its own.
  const { hash } = useLocation();
  useEffect(() => {
    if (!hash) return;
    const frame = requestAnimationFrame(() =>
      document.getElementById(hash.slice(1))?.scrollIntoView(),
    );
    return () => cancelAnimationFrame(frame);
  }, [hash]);

  const { t } = useTranslation();
  usePageMeta({
    title: t("methodologyPage.badge"),
    description: t("methodologyPage.subtitle"),
    path: "/methodology",
  });
  return (
    <Layout>
      {/* Hero */}
      <section className="bg-gradient-to-b from-primary/5 to-background py-16 lg:py-24">
        <div className="container max-w-4xl text-center">
          <Breadcrumbs items={[{ label: t("methodologyPage.badge") }]} />
          <motion.span
            initial="hidden"
            animate="visible"
            variants={fade}
            custom={0}
            className="mb-4 inline-block rounded-full bg-primary/10 px-4 py-1.5 text-xs font-semibold uppercase tracking-wider text-primary"
          >
            {t("methodologyPage.badge")}
          </motion.span>
          <motion.h1
            variants={fade}
            custom={1}
            initial="hidden"
            animate="visible"
            className="mb-4 text-3xl font-bold text-foreground lg:text-5xl"
          >
            {t("methodologyPage.title")}
          </motion.h1>
          <motion.p
            variants={fade}
            custom={2}
            initial="hidden"
            animate="visible"
            className="mx-auto max-w-2xl text-lg text-muted-foreground"
          >
            {t("methodologyPage.subtitle")}
          </motion.p>
        </div>
      </section>

      <div className="container max-w-5xl py-12 space-y-16">
        {/* Data Integration Framework */}
        <section>
          <motion.div
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true }}
            variants={fade}
            custom={0}
          >
            <h2 className="mb-8 text-2xl font-bold text-foreground">
                  {t("methodologyPage.frameworkTitle")}
                </h2>
          </motion.div>

          <div className="grid gap-4 md:grid-cols-4">
            {flowSteps.map((step, i) => (
              <motion.div
                key={step.titleKey}
                initial="hidden"
                whileInView="visible"
                viewport={{ once: true }}
                variants={fade}
                custom={i}
                className="relative"
              >
                <Card className="h-full hover-lift">
                  <CardContent className="pt-6">
                    <div
                      className={`mb-3 flex h-10 w-10 items-center justify-center rounded-lg ${step.color.split(" ")[0]}`}
                    >
                      <step.icon
                        className={`h-5 w-5 ${step.color.split(" ")[1]}`}
                      />
                    </div>
                    <h3 className="mb-2 text-sm font-bold text-foreground">
                      {t(`methodologyPage.${step.titleKey}`)}
                    </h3>
                    <ul className="space-y-1">
                      {step.items.map((item) => (
                        <li
                          key={item}
                          className="flex items-start gap-1.5 text-xs text-muted-foreground"
                        >
                          <CheckCircle2 className="mt-0.5 h-3 w-3 shrink-0 text-michigan-forest-deep" />
                          {item}
                        </li>
                      ))}
                    </ul>
                  </CardContent>
                </Card>
                {i < flowSteps.length - 1 && (
                  <ArrowRight className="absolute -right-3 top-1/2 hidden h-5 w-5 -translate-y-1/2 text-muted-foreground/40 md:block" />
                )}
              </motion.div>
            ))}
          </div>
        </section>

        <Separator />

        {/* Equity-Centered Design Principles */}
        <section>
          <motion.div
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true }}
            variants={fade}
            custom={0}
          >
            <h2 className="mb-8 text-2xl font-bold text-foreground">
                  {t("methodologyPage.equityTitle")}
                </h2>
          </motion.div>

          <div className="grid gap-4 sm:grid-cols-2">
            {equityPrinciples.map((p, i) => (
              <motion.div
                key={p.title}
                initial="hidden"
                whileInView="visible"
                viewport={{ once: true }}
                variants={fade}
                custom={i}
              >
                <Card className="h-full hover-lift">
                  <CardContent className="pt-6">
                    <p.icon className="mb-3 h-5 w-5 text-michigan-coral-deep" />
                    <h3 className="mb-1 text-sm font-bold text-foreground">
                      {p.title}
                    </h3>
                    <p className="mb-3 text-xs text-muted-foreground">
                      {p.desc}
                    </p>
                    <div className="rounded-md bg-muted/50 p-2.5 border border-border">
                      <p className="text-[11px] text-muted-foreground">
                        <span className="font-semibold text-foreground">
                          {t("methodologyPage.example")}:
                        </span>{" "}
                        {p.example}
                      </p>
                    </div>
                  </CardContent>
                </Card>
              </motion.div>
            ))}
          </div>
        </section>

        <Separator />

        {/* Data Normalization */}
        <section>
          <motion.div
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true }}
            variants={fade}
            custom={0}
          >
            <div className="flex items-center gap-3 mb-8">
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-michigan-teal/10">
                <Layers className="h-5 w-5 text-michigan-teal-deep" />
              </div>
              <div>
                <h2 className="text-2xl font-bold text-foreground">
                  Data Normalization & Ingestion
                </h2>
                <p className="text-sm text-muted-foreground">
                  How raw federal datasets become usable civic infrastructure
                </p>
              </div>
            </div>
          </motion.div>

          <div className="space-y-4 mb-6">
            {[
              {
                source: "MDHHS Health Equity & Vital Records",
                desc: "Michigan Department of Health & Human Services racial/ethnic disparity indices, infant mortality reports, chronic disease prevalence by demographics, and Healthy Michigan Plan enrollment. County-level indicators including preventable hospitalizations and life expectancy.",
                frequency: "Annual refresh",
                url: "https://www.michigan.gov/mdhhs",
              },
              {
                source: "County Health Rankings & Roadmaps",
                desc: "University of Wisconsin Population Health Institute rankings across health outcomes and health factors for all 83 Michigan counties. Includes uninsured rates, PCP ratios, food insecurity, and premature mortality.",
                frequency: "Annual release (March)",
                url: "https://www.countyhealthrankings.org/explore-health-rankings/michigan",
              },
              {
                source: "CDC PLACES & BRFSS",
                desc: "County- and census-tract-level chronic disease prevalence estimates (asthma, diabetes, obesity, mental health). Standardized to per-100K rates with age-adjusted denominators for cross-county comparison.",
                frequency: "Annual refresh",
                url: "https://www.cdc.gov/places/",
              },
              {
                source: "CMS Hospital Compare",
                desc: "Hospital quality star ratings, patient experience (HCAHPS), timely and effective care measures, readmission rates. Mapped to internal facility IDs with Leapfrog and ANCC supplementary overlays.",
                frequency: "Monthly refresh",
                url: "https://data.cms.gov/",
              },
              {
                source: "HRSA Data Warehouse",
                desc: "Health Professional Shortage Area (HPSA) designations, Uniform Data System (UDS) reports from 45+ Michigan FQHCs, and health center service area boundaries. Ingested via REST API with county-level FIPS normalization.",
                frequency: "Quarterly refresh",
                url: "https://data.hrsa.gov/",
              },
              {
                source: "IHME Global Burden of Disease",
                desc: "Institute for Health Metrics and Evaluation disease burden estimates, risk factor analysis, and mortality trend modeling. Used for cross-state and international benchmarking in the Research Tools tab.",
                frequency: "Annual refresh",
                url: "https://www.healthdata.org/",
              },
              {
                source: "ACEEE LEAD Tool & DOE",
                desc: "Low-income energy affordability research. No county energy burden figure is shown on this site: none has been confirmed against this source.",
                frequency: "Not in use",
                url: "https://www.aceee.org/",
              },
              {
                source: "EIA State Energy Data System (SEDS)",
                desc: "State-level energy price and consumption data. No SEDS series is shown on this site: the earlier charts had no confirmed source.",
                frequency: "Not in use",
                url: "https://www.eia.gov/state/seds/",
              },
              {
                source: "DOE LEAD Tool (Energy Burden)",
                desc: "County energy burden data. Not shown on this site: no county figure has been confirmed against this source.",
                frequency: "Not in use",
                url: "https://data.openei.org/submissions/6219",
              },
              {
                source: "AirNow API (Real-time Air Quality)",
                desc: "Michigan ZIP-level Air Quality Index from 40+ monitoring stations. Hourly observations for ozone, PM2.5, and PM10 with health guidance.",
                frequency: "Hourly",
                url: "https://docs.airnowapi.org/webservices",
              },
              {
                source: "USGS Water Data (Great Lakes + Inland)",
                desc: "Real-time stream and lake data from 9,375 sites in Michigan. Flow, temperature, and water quality via the new OGC API.",
                frequency: "15-minute intervals",
                url: "https://api.waterdata.usgs.gov/ogcapi/v0/",
              },
              {
                source: "GLOS/Seagull (Great Lakes Buoy Data)",
                desc: "Great Lakes Observing System real-time buoy data: water temperature, waves, chlorophyll, turbidity. 3,154+ datasets via ERDDAP API.",
                frequency: "Real-time",
                url: "https://seagull-erddap.glos.org/erddap/",
              },
              {
                source: "Michigan 211 HSDS API",
                desc: "40,000+ service records statewide covering social services, food, housing, and utilities. HSDS-format data continuously maintained by United Way.",
                frequency: "Continuously maintained",
                url: "https://mi211.org",
              },
              {
                source: "Open States API v3 (Michigan Legislature)",
                desc: "Bill tracking, legislator lookup, vote records, and committee assignments for the Michigan Legislature.",
                frequency: "Session-based updates",
                url: "https://v3.openstates.org/",
              },
              {
                source: "MODA Dashboard (Opioid Data)",
                desc: "Fatal and non-fatal overdoses by county and ZIP code. Michigan's comprehensive opioid surveillance dashboard.",
                frequency: "Monthly refresh",
                url: "https://www.michigan.gov/opioids/category-data",
              },
              {
                source: "MI-SUDDR (Substance Use Data Repository)",
                desc: "ED visits, hospitalizations, and treatment admissions by county for substance use disorders across Michigan.",
                frequency: "Quarterly refresh",
                url: "https://mi-suddr.com/data/",
              },
              {
                source:
                  "GATIS (General Active Transportation Infrastructure Specification)",
                desc: "Bureau of Transportation Statistics open standard (v1.0, March 2026) for sidewalk, bike lane, curb ramp, and transit stop geospatial data. Michigan data via SEMCOG FeatureServer covering 7 SE counties (Wayne, Oakland, Macomb, Washtenaw, Livingston, Monroe, St. Clair). CC0 Public Domain.",
                frequency: "Spec: annual; SEMCOG: quarterly",
                url: "https://dotbts.github.io/BPA/",
              },
              {
                source: "NHTSA FARS (Fatality Analysis Reporting System)",
                desc: "Persons killed in fatal motor-vehicle crashes (accident.csv FATALS column), summed by Michigan county across the 5 most recent published case years (2020-2024). County rate = (5-year count / (5 × population)) × 100,000, using PEP V2024 as the single named population vintage. Suppression rule: counties with fewer than 6 fatal events across the window render the raw 5-year count rather than a noisy per-100k rate (mirrors the MDHHS infant-mortality small-cell threshold). Pulled from NHTSA's bulk CSV release; no API key.",
                frequency: "Annual release; 5-year rolling window in app",
                url: "https://www.nhtsa.gov/research-data/fatality-analysis-reporting-system-fars",
              },
              {
                source: "USDA-FNA SNAP Retailer Locator",
                desc: "Currently authorized SNAP food retailers in Michigan, counted by county from the USDA-FNA (formerly FNS) Historical SNAP Retailer Locator bulk CSV (2005-2025 release, as of 2025-12). 'Currently authorized' = the row's End Date is blank. County rate = (retailer count / population) × 10,000, using PEP V2024 as the single named population vintage. No suppression: this is a count of authorized businesses, not a rare health event. Counties with zero retailers would render 0 rather than blank (none are zero in the current set). Point-to-county aggregation uses the source's own County field, normalized case-insensitively and with periods stripped; no coordinate-to-polygon geocoding was needed. The script asserts row conservation (assigned + dropped = MI currently-authorized total) and halts if more than 1% of rows would drop. Retailers are surfaced as a raw authorized count; the dataset's Store Type field is not interpreted as food-quality. The ArcGIS Hub FeatureServer linked from the USDA SNAP hub returns a Detroit-curated subset (~960 rows for STATE='MI') and is not used.",
                frequency: "Annual release; current-snapshot extract in app",
                url: "https://www.fna.usda.gov/snap/retailer/data",
              },
              {
                source: "SEMCOG Sidewalks & Crosswalks FeatureServer",
                desc: "AI-digitized sidewalk and crosswalk inventory for 7 SE Michigan counties. Attributes include presence, geometry, and surface type. Created from 2019 aerial imagery.",
                frequency: "Quarterly refresh",
                url: "https://gis.semcog.org/server/rest/services/Hosted/Sidewalks_and_Crosswalks/FeatureServer",
              },
              {
                source: "Michigan Broadband Map (MIHI)",
                desc: "Statewide broadband coverage by provider, speed tier, and technology. 95.3% have 25/3 Mbps access but 32.5% remain unsubscribed. BEAD: $1.5B+ allocation. ROBIN: $250M state match.",
                frequency: "Semiannual",
                url: "https://michiganbroadbandmap.com/",
              },
              {
                source: "MPART PFAS GIS (Michigan PFAS Action Response Team)",
                desc: "Interactive map and ArcGIS data layer for 200+ identified PFAS contamination sites across Michigan. Includes site investigation status, contaminant levels, and affected water sources.",
                frequency: "Updated as investigations progress",
                url: "https://www.michigan.gov/egle/maps-data/mpart-pfas-gis",
              },
              {
                source: "MiLeadSafe (Lead Service Line Replacement Tracker)",
                desc: "Statewide dashboard tracking lead service line inventories and replacement progress by water system. Supports the federal Lead & Copper Rule Revisions (LCRR).",
                frequency: "Updated as replacements occur",
                url: "https://www.michigan.gov/mileadsafe",
              },
              {
                source: "NWS Weather API (Alerts & Forecast)",
                desc: "Real-time severe weather alerts and 7-day forecasts for Michigan. Covers all NWS offices serving the state (Detroit, Grand Rapids, Gaylord, Marquette).",
                frequency: "Continuous (alerts) / Hourly (forecast)",
                url: "https://api.weather.gov/",
              },
              {
                source: "CDC PLACES Tract-Level",
                desc: "Census tract-level disease prevalence estimates for diabetes, asthma, obesity, depression, blood pressure, COPD, and stroke. Reveals within-county neighborhood disparities.",
                frequency: "Annual",
                url: "https://data.cdc.gov/resource/cwsq-ngmh.json",
              },
              {
                source: "CMS Physician Compare",
                desc: "Medicare-participating provider data including medical school, graduation year, hospital affiliations, group practice, and Medicare assignment status.",
                frequency: "Quarterly",
                url: "https://data.cms.gov/provider-data/dataset/mj5m-pzi6",
              },
              {
                source: "FDA openFDA (Drug Recalls)",
                desc: "Drug recall enforcement actions by classification (Class I = most serious). Tracks active recalls, recalling firms, and reasons.",
                frequency: "Updated as recalls occur",
                url: "https://api.fda.gov/drug/enforcement.json",
              },
              {
                source: "FEMA National Risk Index",
                desc: "County-level natural hazard risk ratings, expected annual loss, social vulnerability, and community resilience scores for all 83 Michigan counties.",
                frequency: "Annual",
                url: "https://hazards.fema.gov/nri/",
              },
              {
                source: "Census Bureau ACS API (Economic Data)",
                desc: "County-level median income, poverty rate, unemployment, median home value, and median rent for all 83 Michigan counties via the American Community Survey 5-year estimates.",
                frequency: "Annual (Sep)",
                url: "https://api.census.gov/data/2023/acs/acs5",
              },
              {
                source: "USDA Food Access Research Atlas",
                desc: "Census tract food desert classifications (low income + low access at 1/10 miles). County-level aggregation of food desert tracts and affected population.",
                frequency: "Annual",
                url: "https://www.ers.usda.gov/data-products/food-access-research-atlas/",
              },
              {
                source:
                  "United for ALICE (Asset Limited, Income Constrained, Employed)",
                desc: "County-level ALICE Threshold data - households above poverty but below cost of living. Survival Budget breakdowns by household type.",
                frequency: "Annual",
                url: "https://unitedforalice.org/state-overview/michigan",
              },
              {
                source: "EGLE Part 201 Contaminated Sites",
                desc: "Every location in Michigan where environmental contamination has been identified. Includes state-funded and private party cleanup sites regulated by EGLE.",
                frequency: "Updated as sites are identified or remediated",
                url: "https://gis-michigan.opendata.arcgis.com/datasets/egle::part-201-environmental-contamination-sites/about",
              },
              {
                source: "EGLE Brownfields",
                desc: "Sites where EGLE has provided redevelopment incentives - grants, loans, tax increment financing, or free environmental assessments.",
                frequency: "Updated as incentives are awarded",
                url: "https://gis-egle.hub.arcgis.com/maps/egle::brownfields",
              },
              {
                source: "MDOT GIS Open Data",
                desc: "Traffic counts, road classifications, crash data, and bridge conditions for all state-maintained roads.",
                frequency: "Annual (traffic counts), continuous (crash data)",
                url: "https://www.michigan.gov/mdot/business/gis-open-data",
              },
              {
                source: "Michigan GIS Open Data Portal",
                desc: "State-level geospatial datasets - boundaries, demographics, geology, infrastructure. Downloadable as shapefile, KML, CSV, or via ArcGIS REST API.",
                frequency: "Varies by dataset",
                url: "https://gis-michigan.opendata.arcgis.com/",
              },
              {
                source: "Michigan DNR Open Data",
                desc: "State parks, trails, boat launches, campgrounds, game areas, and forest boundaries.",
                frequency: "Varies by dataset",
                url: "https://gis-midnr.opendata.arcgis.com/",
              },
              {
                source: "NREL AFDC (EV Charging Stations)",
                desc: "Alternative fuel station locations including EV chargers, filtered for Michigan. Part of the DOE Alternative Fuels Station Locator.",
                frequency: "Continuously updated",
                url: "https://developer.nrel.gov/docs/transportation/alt-fuel-stations-v1/",
              },
              {
                source: "USDA SNAP Retailer Locator",
                desc: "Authorized SNAP retailers in Michigan - grocery stores, convenience stores, farmers markets. Geocoded with store type classification.",
                frequency: "Continuously updated",
                url: "https://usda-fns.hub.arcgis.com/datasets/USDA-FNS::snap-store-locations/",
              },
              {
                source: "FCC Broadband Data Collection",
                desc: "Location-level broadband availability aggregated to census tract. Served/underserved/unserved classification, provider counts, fiber availability.",
                frequency: "Semiannual",
                url: "https://broadbandmap.fcc.gov/data-download/",
              },
              {
                source: "GTFS Static Feeds (DDOT, SMART, AAATA)",
                desc: "Transit stop locations, routes, and schedules from Michigan's major transit agencies. Parsed from General Transit Feed Specification files.",
                frequency: "Quarterly updates",
                url: "https://www.smartbus.org/About/Developer-Center",
              },
              {
                source: "March of Dimes PeriStats",
                desc: "County-level maternal and infant health indicators - preterm birth, low birth weight, prenatal care access, teen birth rate.",
                frequency: "Annual",
                url: "https://www.marchofdimes.org/peristats/",
              },
              {
                source: "MDHHS Vital Records (Maternal/Infant Mortality)",
                desc: "County-level infant mortality rates with racial breakdowns. Data suppressed where <20 events to protect privacy.",
                frequency: "Annual",
                url: "https://www.michigan.gov/mdhhs/keep-mi-healthy/chronicdiseaseandinjury/vitalrecords",
              },
              {
                source: "EPA EJScreen v2.3 (Archived 2024)",
                desc: "Block-group-level environmental justice indicators: PM2.5, ozone, diesel PM, lead paint, Superfund proximity, demographic indices.",
                frequency: "Archived (Zenodo doi:10.5281/zenodo.14767363)",
                url: "https://www.epa.gov/ejscreen",
              },
              {
                source: "data.michigan.gov (Socrata SODA API)",
                desc: "State open data portal. We use only its dataset APIs (SoQL-queryable JSON endpoints), which the state's data office named as the official route for automated access (MCDA (DTMB) email to the maintainer, Nov 6, 2026). The Michigan.gov Terms of Use otherwise bar automated access. The portal is moving to ArcGIS (MCDA (DTMB) email, Nov 13, 2026), so endpoints may change.",
                frequency: "Varies by dataset",
                url: "https://data.michigan.gov/",
              },
              {
                source: "Access Michigan Compound Access Deficit Index",
                desc: "Weighted composite: food (15%) + broadband (15%) + transit (15%) + healthcare (20%) + SVI (15%) + EJ (10%) + energy (10%). Tiers: Critical ≥75, High ≥50, Moderate ≥25, Low <25.",
                frequency: "Calculated from component data sources",
                url: "/health-equity-atlas",
              },
            ].map((src) => (
              <details
                key={src.source}
                className="group rounded-lg border border-border"
              >
                <summary className="flex items-center justify-between gap-3 px-4 py-3 cursor-pointer hover:bg-muted/50 transition-colors list-none">
                  <span className="text-sm font-medium text-foreground">
                    {src.source}
                  </span>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="rounded-full bg-michigan-teal/15 px-2 py-0.5 text-[10px] font-semibold text-foreground">
                      {src.frequency}
                    </span>
                    <svg
                      className="h-3.5 w-3.5 text-muted-foreground transition-transform group-open:rotate-180"
                      fill="none"
                      viewBox="0 0 24 24"
                      stroke="currentColor"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                        d="M19 9l-7 7-7-7"
                      />
                    </svg>
                  </div>
                </summary>
                <div className="px-4 pb-3 border-t border-border/50">
                  <p className="text-xs text-muted-foreground leading-relaxed mt-2">
                    {src.desc}
                  </p>
                  <a
                    href={src.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-[10px] text-primary underline underline-offset-2 mt-1 inline-block"
                  >
                    {src.url}
                  </a>
                </div>
              </details>
            ))}
          </div>

          <div className="rounded-lg border border-border bg-muted/50 p-4">
            <p className="text-xs text-muted-foreground">
              <span className="font-semibold text-foreground">
                Normalization Pipeline:
              </span>{" "}
              All datasets undergo schema mapping → FIPS code standardization →
              deduplication → geocoding → confidence scoring before entering the
              presentation layer. Records with incomplete geographic identifiers
              are flagged for manual review rather than dropped, ensuring rural
              and tribal area coverage.
            </p>
            <p className="text-xs text-muted-foreground mt-2">
              <span className="font-semibold text-foreground">Caveats:</span>{" "}
              Some county-level data may be suppressed for small populations
              (&lt;20 events) to protect privacy. County energy burden is not shown: no confirmed source. MDHHS disparity indices use
              age-adjusted rates; year-over-year comparisons should account for
              methodology changes. All data has inherent lag (typically 1–2
              years from collection to publication). Known gaps in the public
              record itself - datasets government does not publish, and
              published datasets not yet ingested here - are documented with
              citations on the{" "}
              <Link to="/data-gaps" className="text-primary underline">
                Open Data Gaps
              </Link>{" "}
              page.
            </p>
            <p className="text-xs text-muted-foreground mt-2">
              <a
                href="/data/source-catalog.json"
                className="text-primary underline text-sm"
                download
              >
                Download machine-readable source catalog (JSON)
              </a>
            </p>
          </div>
        </section>

        <Separator />

        {/* Data Freshness Dashboard */}
        <section>
          <DataFreshnessDashboard />
        </section>

        <Separator />

        {/* How search results are ordered */}
        <section>
          <motion.div
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true }}
            variants={fade}
            custom={0}
          >
            <h2 className="mb-8 text-2xl font-bold text-foreground">
                  {t("methodologyPage.rankingTitle")}
                </h2>
          </motion.div>

          <p className="mb-4 text-sm text-muted-foreground leading-relaxed">
            Provider search returns matches from the federal NPI Registry in
            the order the registry returns them. Access Michigan applies no
            composite score, no quality weighting and no paid placement.
          </p>
          <ul className="space-y-2">
            {[
              "You can sort results by name and filter by provider type, gender and care type.",
              "Condition pathways order programs by specialty and service match only.",
              "For hospital quality, the site links to Medicare Care Compare and the Leapfrog lookup. It ingests no quality scores.",
            ].map((rule) => (
              <li
                key={rule}
                className="flex items-start gap-2 text-sm text-muted-foreground"
              >
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-michigan-forest-deep" />
                {rule}
              </li>
            ))}
          </ul>
        </section>

        <Separator />

        {/* How to Read Data */}
        <section>
          <div className="flex items-center gap-3 mb-6">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10">
              <Info className="h-5 w-5 text-primary" />
            </div>
            <div>
              <h2 className="text-2xl font-bold text-foreground">
                How to Read Data on Access Michigan
              </h2>
              <p className="text-sm text-muted-foreground">
                Every metric is labeled so you always know what you're looking
                at
              </p>
            </div>
          </div>

          <div className="space-y-4">
            <div className="rounded-lg border border-border p-4">
              <div className="flex items-start gap-3">
                <DataClassification type="verified" />
              </div>
              <p className="text-sm text-muted-foreground mt-2">
                This data comes directly from an authoritative public source
                (CMS, CDC, HRSA, Census, MDHHS) and has been validated through
                our ingestion pipeline. It reflects real-world measurements.
              </p>
            </div>

            <div className="rounded-lg border border-border p-4">
              <div className="flex items-start gap-3">
                <DataClassification type="modeled" />
              </div>
              <p className="text-sm text-muted-foreground mt-2">
                This value is computed from verified public datasets using a
                transparent formula. The Civic Insight Score, for example,
                combines four U.S. Census Bureau ACS measures - median household
                income (B19013), poverty rate (B17001), share of adults 25+ with
                a bachelor's degree or higher (B15003), and unemployment rate (B23025) -
                into a single 0–100 index. Each input is mapped to a 0–100
                sub-score and averaged. When the Census API is unavailable for a
                selected county, the score renders as "data unavailable" rather
                than falling back to a default value.
              </p>
            </div>

            <div className="rounded-lg border border-border p-4">
              <div className="flex items-start gap-3">
                <DataClassification type="projected" />
              </div>
              <p className="text-sm text-muted-foreground mt-2">
                This content demonstrates what the platform can do using
                realistic scenarios. It is not a measured outcome. Case studies,
                example scores, and projected analyses carry this label.
              </p>
            </div>

            <div className="rounded-lg border border-border p-4">
              <div className="flex items-start gap-3">
                <DataClassification type="pending" />
              </div>
              <p className="text-sm text-muted-foreground mt-2">
                Data for this geography is not yet available. Access Michigan is
                expanding coverage - when a county or metric lacks sufficient
                source data, we show this label rather than displaying
                incomplete information.
              </p>
            </div>
          </div>
        </section>

        {/* SDOH Funnel methodology */}
        <section id="sdoh-funnel">
          <div className="flex items-center gap-3 mb-6">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10">
              <Info className="h-5 w-5 text-primary" />
            </div>
            <div>
              <h2 className="text-2xl font-bold text-foreground">
                SDOH Detection Gap Funnel
              </h2>
              <p className="text-sm text-muted-foreground">
                How the 1.77M → 7,105 funnel is constructed
              </p>
            </div>
          </div>
          <div className="space-y-3 text-sm text-muted-foreground">
            <p>
              The Detection Gap funnel is a{" "}
              <strong className="text-foreground">modeled estimate</strong>, not
              measured Michigan outcomes. It applies published national
              benchmark rates to Michigan's Medicaid MCO enrollment to
              illustrate where the SDOH screening and referral pipeline loses
              people between eligibility and documented benefit.
            </p>
            <ul className="list-disc pl-5 space-y-1.5">
              <li>
                <strong className="text-foreground">Starting pool:</strong>{" "}
                1,772,000 Michigan Medicaid MCO beneficiaries (HMA March 2025
                enrollment report).
              </li>
              <li>
                <strong className="text-foreground">Screening rate:</strong>{" "}
                27.0% applied as reference, anchored on Trinity Health's
                published 27.4% rate across 1M+ outpatients (FY2025).
              </li>
              <li>
                <strong className="text-foreground">
                  Positive-screen rate:
                </strong>{" "}
                ~27% national average (NACHC 2023 SDOH Screening Report).
              </li>
              <li>
                <strong className="text-foreground">
                  Referral-to-services rate:
                </strong>{" "}
                ~50% national average (CMS Accountable Health Communities Model,
                final evaluation).
              </li>
              <li>
                <strong className="text-foreground">
                  Referral completion rate:
                </strong>{" "}
                ~11% national average (Health Affairs 2023 meta-analysis of
                closed-loop referral studies).
              </li>
              <li>
                <strong className="text-foreground">
                  Health improvement documented:
                </strong>{" "}
                Not quantified - no publicly available Michigan-specific data.
              </li>
            </ul>
            <p className="text-xs text-muted-foreground/70">
              What this funnel is not: a count of Michigan residents whose needs
              were actually met, a peer-reviewed study, or a claim that the
              national benchmarks apply uniformly to every Michigan MCO. Use it
              to size the gap, not to audit a specific program.
            </p>
          </div>
        </section>

        {/* Limitations & Known Gaps */}
        <section id="limitations">
          <div className="flex items-center gap-3 mb-6">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-amber-500/10">
              <Info className="h-5 w-5 text-amber-600 dark:text-amber-400" />
            </div>
            <div>
              <h2 className="text-2xl font-bold text-foreground">
                Limitations & Known Gaps
              </h2>
              <p className="text-sm text-muted-foreground">
                What we don't have yet, and what to watch for
              </p>
            </div>
          </div>
          <div className="space-y-3">
            {[
              "ZIP-level data: Most health and socioeconomic metrics are available only at the county level. When shown for ZIPs, they represent county-level values applied to that ZIP's county.",
              "Data lag: CMS and CDC datasets are typically 6–12 months behind current conditions. Census ACS data reflects 5-year rolling estimates.",
              "Coverage gaps: Not all facilities and providers in Michigan are listed. Coverage is expanding continuously as new data sources are integrated.",
              "Modeled indices: Composite scores (e.g., Civic Insight Score) combine verified data using documented formulas, but the resulting index is a model, not a direct measurement.",
              "Utility stress: Disconnection, arrears, and assistance participation levels are currently modeled placeholders pending integration of MPSC quarterly data.",
              "No individual claims data: All data is population-level. We do not access or display individual health records, claims, or member information.",
            ].map((item, i) => (
              <div
                key={i}
                className="flex gap-3 rounded-lg border border-border p-3"
              >
                <Info className="mt-0.5 h-4 w-4 flex-shrink-0 text-amber-600 dark:text-amber-400" />
                <p className="text-sm text-muted-foreground">{item}</p>
              </div>
            ))}
          </div>
        </section>

        <Separator />

        {/* How we keep this honest */}
        <section>
          <div className="flex items-center gap-3 mb-6">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-michigan-forest/10">
              <Shield className="h-5 w-5 text-michigan-forest-deep" />
            </div>
            <div>
              <h2 className="text-2xl font-bold text-foreground">
                How we keep this honest
              </h2>
              <p className="text-sm text-muted-foreground">
                Our commitments to data integrity
              </p>
            </div>
          </div>
          <div className="rounded-xl border border-michigan-forest/20 bg-michigan-forest/[0.03] p-6 space-y-3">
            {[
              "No pay-to-play listings.",
              "If we don't have data for a ZIP or topic, we say so instead of guessing.",
              "Every number is either from a named public dataset or a clearly labeled modeled index, with methods in one place.",
              "When we find mistakes or better methods, we fix them and update this page.",
            ].map((bullet) => (
              <div
                key={bullet}
                className="flex items-start gap-2 text-sm text-muted-foreground"
              >
                <CheckCircle2 className="h-4 w-4 mt-0.5 shrink-0 text-michigan-forest-deep" />
                {bullet}
              </div>
            ))}
            <p className="text-xs text-muted-foreground italic pt-1">
              We invite researchers, journalists, and community partners to
              audit our methods and tell us what they see.{" "}
              <a
                href="/contact?subject=Methods%20audit"
                className="text-primary underline underline-offset-2 font-medium"
              >
                Contact us here →
              </a>
            </p>
          </div>
        </section>

        <Separator />

        {/* Trust & Data Fixes Log */}
        <section id="trust-log">
          <div className="flex items-center gap-3 mb-6">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10">
              <FileText className="h-5 w-5 text-primary" />
            </div>
            <div>
              <h2 className="text-2xl font-bold text-foreground">
                Trust & Data Fixes
              </h2>
              <p className="text-sm text-muted-foreground">
                Concrete corrections we've made to improve accuracy
              </p>
            </div>
          </div>
          <div className="space-y-3">
            {[
              {
                fix: "Provider shortage areas: HRSA's file repeats each designation once per census tract, and we counted every row. Designation counts and clinician shortfalls on county pages were far too high (Wayne County primary care read 310 designations and 7,283 clinicians short; it is 18 and about 106). Each designation is now counted once.",
                date: "December 2026",
              },
              {
                fix: "Household broadband: our figure was labeled as any broadband subscription but used the Census column for cable, fiber and DSL only, so it ran too low in every county. It now uses the any-type column.",
                date: "December 2026",
              },
              {
                fix: "Removed fabricated impact projections from About page; all impact copy now describes goals qualitatively until measured outcomes are available.",
                date: "March 2026",
              },
              {
                fix: "Replaced aspirational performance claims ('Sub-3-second loads on 3G', 'automated weekly pulls') with accurate present-tense descriptions.",
                date: "March 2026",
              },
              {
                fix: "Moved community events contact info into a safe public view to protect organizer privacy.",
                date: "February 2026",
              },
              {
                fix: "Restricted direct reads on ingestion logs and internal tables; added RLS policies to all public-facing tables.",
                date: "February 2026",
              },
              {
                fix: "Labeled all composite scores (Civic Insight Score, access gap index) as 'Modeled estimate' with methodology links.",
                date: "February 2026",
              },
              {
                fix: "Removed fabricated impact offsets from beta counters; all impact numbers now come from real data.",
                date: "February 2026",
              },
            ].map((entry, i) => (
              <div
                key={i}
                className="flex gap-3 rounded-lg border border-border p-3"
              >
                <CheckCircle2 className="mt-0.5 h-4 w-4 flex-shrink-0 text-michigan-forest-deep" />
                <div>
                  <p className="text-sm text-muted-foreground">{entry.fix}</p>
                  <p className="text-[10px] text-muted-foreground mt-1">
                    {entry.date}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </section>

        <Separator />

        {/* Future Integration Note */}
        <section className="space-y-4">
          <h2 className="text-xl font-semibold flex items-center gap-2">
            <Eye className="h-5 w-5 text-primary" /> Future Data Integration
            Plans
          </h2>
          <Card>
            <CardContent className="p-5 space-y-3">
              <p className="text-sm text-muted-foreground leading-relaxed">
                All data on Access Michigan is currently population-level and
                sourced from public agencies. We do not access individual
                claims, member records, or protected health information (PHI).
              </p>
              <p className="text-sm text-muted-foreground leading-relaxed">
                <strong>Looking ahead:</strong> In the future, we may let users
                securely connect their own health plan - for example, through
                Patient Access APIs (FHIR-based) - so they can see personal
                coverage and claims alongside community data. This will be
                opt-in, heavily protected with encryption and consent
                management, and never shared with third parties or used for
                marketing.
              </p>
              <p className="text-sm text-muted-foreground leading-relaxed">
                This feature is not yet implemented. When it is, we will
                document its privacy architecture, data handling practices, and
                user consent flows on this page.
              </p>
            </CardContent>
          </Card>
        </section>

        <Separator />

        {/* Standards and the open-data ecosystem */}
        <section id="open-data-ecosystem">
          <div className="flex items-center gap-3 mb-6">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10">
              <Globe className="h-5 w-5 text-primary" />
            </div>
            <div>
              <h2 className="text-2xl font-bold text-foreground">
                Standards and the open-data ecosystem
              </h2>
              <p className="text-sm text-muted-foreground">
                The civic-data lineage AccessMI follows
              </p>
            </div>
          </div>

          <Card>
            <CardContent className="p-6 space-y-4">
              <p className="text-sm text-muted-foreground leading-relaxed">
                AccessMI does not originate data. It organizes public federal
                and state data into a county and ZIP view, following open-data
                and provenance norms developed over the past two decades.
                AccessMI is independent and is not affiliated with or endorsed
                by any of the organizations below.
              </p>

              <ul className="space-y-4">
                <li className="text-sm text-muted-foreground leading-relaxed">
                  <strong className="text-foreground">
                    Sunlight Foundation (2006 to 2020).
                  </strong>{" "}
                  A nonpartisan open-government nonprofit that authored widely
                  adopted open data policy guidelines: publish open by default,
                  in machine-readable formats, with data inventories, and
                  connect open data to public accountability. The organization
                  ceased operations in September 2020. Its guidance remains an
                  archived reference that shaped open-data policy in more than
                  100 US cities. Link:{" "}
                  <a
                    href="https://sunlightfoundation.com/opendataguidelines/"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-primary underline underline-offset-2 break-words"
                  >
                    https://sunlightfoundation.com/opendataguidelines/
                  </a>
                </li>

                <li className="text-sm text-muted-foreground leading-relaxed">
                  <strong className="text-foreground">
                    Data Foundation (founded 2016).
                  </strong>{" "}
                  A Washington, DC nonpartisan think tank whose research and
                  advocacy contributed to major federal data laws, including the
                  OPEN Government Data Act and the {EVIDENCE_ACT_NAME} (the
                  Evidence Act), which established open by default as the
                  standard for federal data. Link:{" "}
                  <a
                    href="https://datafoundation.org/"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-primary underline underline-offset-2 break-words"
                  >
                    https://datafoundation.org/
                  </a>
                </li>

                <li className="text-sm text-muted-foreground leading-relaxed">
                  <strong className="text-foreground">
                    Open Knowledge Foundation and CKAN.
                  </strong>{" "}
                  CKAN is the leading open-source platform for government data
                  portals, first built in 2005 to 2006 and held in trust by the
                  Open Knowledge Foundation. It powers national catalogs
                  including the United States' Data.gov and the United Kingdom's
                  data.gov.uk, and was recognized as a Digital Public Good in
                  2023. Links:{" "}
                  <a
                    href="https://ckan.org/"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-primary underline underline-offset-2 break-words"
                  >
                    https://ckan.org/
                  </a>{" "}
                  and{" "}
                  <a
                    href="https://okfn.org/"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-primary underline underline-offset-2 break-words"
                  >
                    https://okfn.org/
                  </a>
                </li>

                <li className="text-sm text-muted-foreground leading-relaxed">
                  <strong className="text-foreground">
                    Digital Public Goods Alliance.
                  </strong>{" "}
                  A global initiative that defines digital public goods as
                  open-source software, open data, open standards, open content,
                  and open AI systems that follow privacy and other best
                  practices, do no harm, and advance the United Nations
                  Sustainable Development Goals. Link:{" "}
                  <a
                    href="https://digitalpublicgoods.net/"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-primary underline underline-offset-2 break-words"
                  >
                    https://digitalpublicgoods.net/
                  </a>
                </li>

                <li className="text-sm text-muted-foreground leading-relaxed">
                  <strong className="text-foreground">
                    Federal open data.
                  </strong>{" "}
                  The OPEN Government Data Act and the Evidence Act direct
                  federal agencies to publish non-sensitive data openly and in
                  machine-readable form, with the Office of Management and
                  Budget issuing implementation guidance. Data.gov is the
                  federal open-data catalog. For health, the Department of
                  Health and Human Services operates HealthData.gov, the home of
                  HHS Open Data, which published a Living HHS Open Data Plan
                  (version 1.0) in July 2025. Links:{" "}
                  <a
                    href="https://data.gov/"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-primary underline underline-offset-2 break-words"
                  >
                    https://data.gov/
                  </a>{" "}
                  and{" "}
                  <a
                    href="https://healthdata.gov/"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-primary underline underline-offset-2 break-words"
                  >
                    https://healthdata.gov/
                  </a>
                </li>
              </ul>

              <p className="text-sm text-muted-foreground leading-relaxed">
                AccessMI consumes this kind of primary public data and labels
                every figure by integrity tier (verified, modeled, or projected)
                and, where relevant, by geographic resolution, so users can
                trace each number to its source.
              </p>
            </CardContent>
          </Card>
        </section>

        <Separator />

        {/* Geographic resolution */}
        <section id="geographic-resolution">
          <div className="flex items-center gap-3 mb-6">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10">
              <Globe className="h-5 w-5 text-primary" />
            </div>
            <div>
              <h2 className="text-2xl font-bold text-foreground">
                Geographic resolution
              </h2>
              <p className="text-sm text-muted-foreground">
                How county, ZIP, tract, and point figures are labeled
              </p>
            </div>
          </div>

          <Card>
            <CardContent className="p-6 space-y-4">
              <p className="text-sm text-muted-foreground leading-relaxed">
                <strong className="text-foreground">
                  Geographic resolution.
                </strong>{" "}
                AccessMI labels each figure by the geographic level at which it
                is actually reported, separate from its integrity tier. State
                figures come from statewide vital-statistics aggregates or
                federal household surveys aggregated to the state. County
                figures come from federal county-level sources keyed to FIPS
                codes. ZCTA figures are reported at the ZIP Code Tabulation Area
                level, the Census Bureau's approximation of USPS ZIP codes.
                Tract figures come from census tracts. Point figures describe a
                specific site, such as a clinic or a monitoring station. When
                you enter a ZIP code, some figures shown are county-level and
                reflect the whole county that contains your ZIP, not your ZIP
                alone. ZCTAs do not align perfectly with ZIP codes and can cross
                county lines, so a single ZIP can fall within more than one
                county. Where a county-level value is shown in a ZIP context,
                AccessMI says so. Where a value has been apportioned from a
                larger area down to a ZIP, it is labeled modeled.
              </p>

              <div>
                <p className="text-xs font-semibold uppercase tracking-widest text-foreground mb-2">
                  Badge labels
                </p>
                <ul className="grid gap-2 text-sm text-muted-foreground sm:grid-cols-2">
                  <li>
                    <strong className="text-foreground">State</strong> - the
                    entire state, from statewide vital statistics or a federal
                    survey aggregated to the state.
                  </li>
                  <li>
                    <strong className="text-foreground">County</strong> -
                    reported at the county FIPS level.
                  </li>
                  <li>
                    <strong className="text-foreground">ZCTA</strong> - the
                    Census ZIP Code Tabulation Area approximating a USPS ZIP.
                  </li>
                  <li>
                    <strong className="text-foreground">Tract</strong> - census
                    tract or block group.
                  </li>
                  <li>
                    <strong className="text-foreground">Point</strong> - a
                    specific site (clinic, FQHC, monitoring station).
                  </li>
                  <li>
                    <strong className="text-foreground">Modeled to ZCTA</strong>{" "}
                    - apportioned from a larger area; paired with the MODELED
                    integrity tier.
                  </li>
                  <li>
                    <strong className="text-foreground">
                      Resolution unverified
                    </strong>{" "}
                    - native resolution not yet confirmed against the upstream
                    source.
                  </li>
                </ul>
              </div>
            </CardContent>
          </Card>

          <Card className="mt-4">
            <CardContent
              id="modeled-figures"
              className="scroll-mt-32 p-6 space-y-3 text-sm text-muted-foreground leading-relaxed"
            >
              <h3 className="text-base font-semibold text-foreground">
                Why figures are labeled modeled
              </h3>
              <p>{GENERAL_MODELED_METHOD}</p>
              <ul className="list-disc pl-5 space-y-2">
                <li>Civic Insight Score. {CIVIC_SCORE_WHY}</li>
                <li>Shortage designations by county. {HPSA_ROLLUP_METHOD}</li>
                <li>Benefit cliffs. {CLIFF_METHOD}</li>
                <li>ALICE households. {ALICE_METHOD}</li>
                <li>Michigan Saves totals. {MICHIGAN_SAVES_METHOD}</li>
                <li>Bottle return rate. {BOTTLE_RETURN_METHOD}</li>
                <li>Invasive species spending. {INVASIVE_SPENDING_METHOD}</li>
              </ul>
            </CardContent>
          </Card>
          <Card className="mt-4">
            <CardContent
              id="michigan-places-figures"
              className="scroll-mt-32 p-6 space-y-3 text-sm text-muted-foreground leading-relaxed"
            >
              <h3 className="text-base font-semibold text-foreground">
                Michigan figures beside ZIP health estimates
              </h3>
              <p>
                <strong className="text-foreground">Why modeled.</strong> CDC
                PLACES publishes estimates for counties, ZIP areas and the
                nation, but no Michigan state row. So that a ZIP is compared
                with a figure made the same way, AccessMI calculates one.
              </p>
              <p>
                <strong className="text-foreground">How.</strong> For each
                measure we take the crude prevalence for all 83 counties from
                the {PLACES_COUNTY_VINTAGE} and average them, weighting each
                county by its adults 18+. Some measures cover a narrower group
                (for example uninsured adults 18-64), so that weighting is
                approximate. All Teeth Lost covers adults 65+ and has no
                Michigan figure. No confidence interval can be calculated.
              </p>
              <p>
                <strong className="text-foreground">Cross-check.</strong> CDC's
                direct BRFSS {BRFSS_CHECK_YEAR} survey of Michigan:{" "}
                {BRFSS_CHECK_TEXT}. The survey and the model are different
                methods, so the figures differ.
              </p>
              <p>
                A Michigan figure is withheld when the ZIP estimate comes from a
                different survey year.
              </p>
            </CardContent>
          </Card>
          <Card className="mt-4">
            <CardContent
              id="michigan-irs-figures"
              className="scroll-mt-32 p-6 space-y-3 text-sm text-muted-foreground leading-relaxed"
            >
              <h3 className="text-base font-semibold text-foreground">
                ZIP and Michigan income figures from IRS returns
              </h3>
              <p>{IRS_RATIO_METHOD}</p>
              <p>
                Source:{" "}
                <a className="underline" href={IRS_SOI_URL}>
                  IRS SOI ZIP Code Data, {IRS_SOI_VINTAGE}
                </a>
              </p>
            </CardContent>
          </Card>
          <Card className="mt-4">
            <CardContent
              id="city-ranker-score"
              className="scroll-mt-32 p-6 space-y-3 text-sm text-muted-foreground leading-relaxed"
            >
              <h3 className="text-base font-semibold text-foreground">
                City Ranker score
              </h3>
              <p>
                <strong className="text-foreground">Why modeled.</strong>{" "}
                No agency publishes a city score. AccessMI computes one, so it is an estimate of fit and not a measurement.
              </p>
              <p>
                <strong className="text-foreground">Inputs.</strong>{" "}
                City property tax millage (the site's Michigan tax table) and two figures for the city's county from County Health Rankings 2025: the uninsured rate and the food insecurity rate. The millage figures have not been re-verified.
              </p>
              <p>
                <strong className="text-foreground">Formula.</strong>{" "}
                Affordability = 100 - (millage / 70 x 100), not below 0. Health = 100 - (4 x uninsured rate + 1.5 x food insecurity rate), kept between 0 and 100. Score = the average of the two, weighted by your sliders (50 and 50 to start), rounded. The caps and multipliers are AccessMI's choice.
              </p>
              <p>
                <strong className="text-foreground">Withheld.</strong>{" "}
                Schools, safety and environment are left out: their county figures (graduation rate, violent crime rate, drinking water compliance) could not be reproduced from a source.
              </p>
            </CardContent>
          </Card>
          <Card className="mt-4">
            <CardContent
              id="sdoh-index"
              className="scroll-mt-32 p-6 space-y-3 text-sm text-muted-foreground leading-relaxed"
            >
              <h3 className="text-base font-semibold text-foreground">
                SDOH Vulnerability Index
              </h3>
              <p>
                <strong className="text-foreground">Why modeled.</strong>{" "}
                No agency publishes this index. AccessMI rescales county figures to 0-100 (higher is more vulnerable) and combines them.
              </p>
              <p>
                <strong className="text-foreground">Inputs.</strong>{" "}
                Census ACS 5-year {ACS_KEY_VINTAGE} (poverty, rent burden, median rent, median household income, households with a vehicle, mean commute) and County Health Rankings 2025 (uninsured rate, people per primary care physician, food insecurity).
              </p>
              <ul className="list-disc pl-5 space-y-1">
                <li>Healthcare access: uninsured / 12 x 50 + people per physician / 8,000 x 50.</li>
                <li>Economic stress: poverty rate / 30 x 100.</li>
                <li>Housing instability: rent burden / 60 x 50 + (12 x median rent / median income) / 0.5 x 50.</li>
                <li>Food security: food insecurity / 22 x 60 + (100 - vehicle access) / 20 x 40.</li>
                <li>Transportation: commute minutes / 40 x 50 + (100 - vehicle access) / 20 x 50.</li>
              </ul>
              <p>
                <strong className="text-foreground">Weights.</strong>{" "}
                Each dimension is capped at 100 and starts at 20 percent. Sliders (0 to 50) are rescaled to shares of 100 and rounded. The caps and weights are AccessMI's choice.
              </p>
              <p>
                <strong className="text-foreground">Withheld.</strong>{" "}
                Social isolation (high school graduation plus a rural adjustment) and the unemployment part of economic stress are left out: those county figures could not be reproduced from a source. A county missing an input is not ranked, and is named with the reason.
              </p>
            </CardContent>
          </Card>
        </section>

        <Separator />

        <section id="how-built" className="space-y-2">
          <h2 className="text-2xl font-bold text-foreground">
            How this site is built
          </h2>
          <p className="text-sm text-muted-foreground leading-relaxed">
            Built with help from a range of AI tools and cross-checked across
            them. Facts are checked against the sources cited. When we get
            something wrong, we fix it and list it under{" "}
            <a href="#trust-log" className="underline">
              Trust & Data Fixes
            </a>
            .
          </p>
        </section>

        <Separator />

        {/* Citation registry (system of record) */}
        <SourcesRegistry />
      </div>
    </Layout>
  );
}
