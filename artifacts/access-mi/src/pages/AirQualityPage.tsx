import { useState } from "react";
import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import {
  Wind,
  ArrowLeft,
  AlertTriangle,
  Factory,
  Info,
  Loader2,
  ExternalLink,
  Shield,
} from "lucide-react";
import Layout from "@/components/layout/Layout";
import Breadcrumbs from "@/components/layout/Breadcrumbs";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { usePageMeta } from "@/hooks/usePageMeta";
import { useECHOFacilities } from "@/hooks/useEPAEcho";
import { EchoMichiganNote } from "@/components/shared/EchoMichiganNote";
import AirQualityChecker from "@/components/environment/AirQualityChecker";
import { DataUnavailable } from "@/components/shared/EmptyState";


const fadeUp = {
  hidden: { opacity: 0, y: 20 },
  visible: (i: number) => ({
    opacity: 1,
    y: 0,
    transition: { delay: i * 0.08, duration: 0.5 },
  }),
};

const COUNTIES = [
  "Wayne",
  "Oakland",
  "Macomb",
  "Kent",
  "Genesee",
  "Washtenaw",
  "Ingham",
  "Kalamazoo",
  "Saginaw",
];

export default function AirQualityPage() {
  usePageMeta({
    title: "Michigan Air Quality by County | Access Michigan",
    description:
      "County-level air quality data for Michigan. Source: EPA AirNow.",
    path: "/environment/air",
  });

  const [selectedCounty, setSelectedCounty] = useState<string | null>(null);
  const {
    data: echo,
    isLoading,
    isError,
  } = useECHOFacilities(selectedCounty);


  const facilities = echo?.facilities;
  const summary = echo?.summary;
  // County-wide counts from ECHO's own summary; "-" when ECHO omits one.
  const fmt = (n: number | null | undefined) =>
    n === null || n === undefined ? "-" : n.toLocaleString();
  const withNoncompliance = summary?.noncompliance3yr ?? null;
  const withFormalAction = summary?.formalAction5yr ?? null;

  return (
    <Layout>
      <Breadcrumbs
        items={[
          { label: "Environment", href: "/environment" },
          { label: "Air Quality & Toxics" },
        ]}
      />

      <section className="relative overflow-hidden bg-gradient-to-br from-slate-500/10 via-primary/5 to-background py-16 md:py-20">
        <div className="container">
          <motion.div
            initial="hidden"
            animate="visible"
            className="mx-auto max-w-3xl text-center"
          >
            <motion.div
              variants={fadeUp}
              custom={0}
              className="mb-4 inline-flex items-center gap-2 rounded-full bg-primary/10 px-4 py-1.5"
            >
              <Wind className="h-4 w-4 text-primary" />
              <span className="text-sm font-medium text-primary">
                Air Quality & Toxic Environment
              </span>
            </motion.div>
            <motion.h1
              variants={fadeUp}
              custom={1}
              className="mb-4 text-4xl font-bold text-foreground md:text-5xl"
            >
              Know what's in your air.
            </motion.h1>
            <motion.p
              variants={fadeUp}
              custom={2}
              className="text-lg text-muted-foreground"
            >
              Live AQI. EPA-regulated facilities. Toxic release data. County by
              county.
            </motion.p>
            <motion.p
              variants={fadeUp}
              custom={3}
              className="text-xs text-muted-foreground/70 mt-2"
            >
              AirNow API · EPA ECHO · EPA TRI · EPA NPL
            </motion.p>
          </motion.div>
        </div>
      </section>

      <div className="container py-10 space-y-10">
        {/* Live AQI */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base flex items-center gap-2">
              <Wind className="h-4 w-4 text-primary" />
              Live Air Quality
            </CardTitle>
            <p className="text-xs text-muted-foreground">
              Real-time AQI from EPA AirNow monitoring stations across Michigan
            </p>
          </CardHeader>
          <CardContent>
            <AirQualityChecker />
          </CardContent>
        </Card>

        {/* EPA ECHO Facility Tracker */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base flex items-center gap-2">
              <Factory className="h-4 w-4 text-amber-600" />
              EPA ECHO Facility Tracker
            </CardTitle>
            <p className="text-xs text-muted-foreground">
              Select a county to see EPA-regulated facilities, violations, and
              enforcement actions. Source: EPA ECHO weekly data file
            </p>
          </CardHeader>
          <CardContent>
            <Select
              value={selectedCounty ?? ""}
              onValueChange={(v) => setSelectedCounty(v || null)}
            >
              <SelectTrigger className="w-52 mb-4">
                <SelectValue placeholder="Select county" />
              </SelectTrigger>
              <SelectContent>
                {COUNTIES.map((c) => (
                  <SelectItem key={c} value={c}>
                    {c} County
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            {isLoading && (
              <div className="flex items-center gap-2 text-sm text-muted-foreground py-4">
                <Loader2 className="h-4 w-4 animate-spin" /> Querying EPA
                ECHO...
              </div>
            )}

            {/* A failed ECHO query must never render as 0 facilities and
                0 violations - that reads as a clean compliance record. */}
            {isError && !isLoading && (
              <DataUnavailable
                variant="error"
                label="EPA ECHO data is not available for this county yet"
                detail="This county is not in our ECHO snapshot. Facility and violation counts are not shown. Check echo.epa.gov directly."
              />
            )}



            {echo && summary && facilities && summary.total > 0 && (
              <div className="space-y-4">
                {/* Summary */}
                <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
                  <div className="rounded-lg border border-border p-3 text-center">
                    <p className="text-2xl font-bold text-foreground tabular-nums">
                      {fmt(summary.total)}
                    </p>
                    <p className="text-[10px] text-muted-foreground">
                      Active Regulated Facilities
                    </p>
                  </div>
                  <div className="rounded-lg border border-border p-3 text-center">
                    <p
                      className={`text-2xl font-bold tabular-nums ${(withNoncompliance ?? 0) > 0 ? "text-red-600" : "text-foreground"}`}
                    >
                      {fmt(withNoncompliance)}
                    </p>
                    <p className="text-[10px] text-muted-foreground">
                      In Noncompliance (last 3 yrs)
                    </p>
                  </div>
                  <div className="rounded-lg border border-border p-3 text-center">
                    <p className="text-2xl font-bold text-foreground tabular-nums">
                      {fmt(summary.tri)}
                    </p>
                    <p className="text-[10px] text-muted-foreground">
                      TRI Reporters
                    </p>
                  </div>
                  <div className="rounded-lg border border-border p-3 text-center">
                    <p
                      className={`text-2xl font-bold tabular-nums ${(withFormalAction ?? 0) > 0 ? "text-amber-600" : "text-foreground"}`}
                    >
                      {fmt(withFormalAction)}
                    </p>
                    <p className="text-[10px] text-muted-foreground">
                      With Formal Enforcement (last 5 yrs)
                    </p>
                  </div>
                </div>

                {/* Top violating facilities */}
                {facilities.some((f) => (f.qtrsNoncompliance3yr ?? 0) > 0) && (
                  <div>
                    <p className="text-xs font-semibold text-foreground mb-2">
                      Facilities with Quarters in Noncompliance (last 3 yrs)
                    </p>
                    <div className="space-y-2">
                      {facilities
                        .filter((f) => (f.qtrsNoncompliance3yr ?? 0) > 0)
                        .sort(
                          (a, b) =>
                            (b.qtrsNoncompliance3yr ?? 0) -
                            (a.qtrsNoncompliance3yr ?? 0),
                        )
                        .slice(0, 5)
                        .map((f) => (
                          <div
                            key={f.id}
                            className="rounded-lg border border-red-200/50 dark:border-red-900/30 p-3"
                          >
                            <div className="flex items-start justify-between">
                              <div>
                                <p className="text-sm font-medium text-foreground">
                                  {f.name}
                                </p>
                                <p className="text-[10px] text-muted-foreground">
                                  {f.address}, {f.city}
                                </p>
                              </div>
                              <Badge className="text-[10px] bg-red-100 text-red-700 dark:bg-red-950/30 dark:text-red-400">
                                {f.qtrsNoncompliance3yr} of 12 quarters
                              </Badge>
                            </div>
                            <div className="flex flex-wrap gap-1 mt-2">
                              {f.programs.map((p) => (
                                <Badge
                                  key={p}
                                  variant="outline"
                                  className="text-[9px]"
                                >
                                  {p}
                                </Badge>
                              ))}
                              {f.triReporter && (
                                <Badge
                                  variant="outline"
                                  className="text-[9px] border-amber-300 text-amber-600"
                                >
                                  TRI Reporter
                                </Badge>
                              )}
                            </div>
                          </div>
                        ))}
                    </div>
                  </div>
                )}

                <p className="text-[9px] text-muted-foreground/60">
                  Source: EPA ECHO Enforcement & Compliance History Online,
                  active facilities, fetched{" "}
                  {new Date(echo.asOf).toLocaleDateString("en-US", {
                    month: "long",
                    day: "numeric",
                    year: "numeric",
                  })}
                  . Counts and the list cover every active facility in the county;
                  the list shows the five with the most quarters in noncompliance.
                </p>
                <EchoMichiganNote />
              </div>
            )}
            {summary && summary.total === 0 && selectedCounty && (
              <p className="text-sm text-muted-foreground py-4">
                No active regulated facilities found for {selectedCounty} County
                in EPA ECHO. This may indicate an API limitation - check
                echo.epa.gov directly.
              </p>
            )}
          </CardContent>
        </Card>

        {/* SE Michigan Air Equity Callout */}
        <Card className="border-red-200/50 dark:border-red-900/30 bg-red-50/30 dark:bg-red-950/10">
          <CardContent className="py-5">
            <div className="flex items-start gap-3">
              <AlertTriangle className="h-5 w-5 text-red-500 shrink-0 mt-0.5" />
              <div>
                <h3 className="text-sm font-bold text-foreground mb-1">
                  Southeast Michigan Air Quality & Equity
                </h3>
                <p className="text-xs text-muted-foreground leading-relaxed">
                  Southeast Michigan has historically been one of the most
                  polluted air quality regions in the Midwest, with Wayne County
                  ranking among the worst nationally for PM2.5-related mortality
                  risk. Communities in southwest Detroit, Dearborn, and River
                  Rouge face disproportionate exposure to industrial emissions.
                </p>
                <p className="text-[9px] text-muted-foreground/60 mt-2">
                  Source: American Lung Association State of the Air · EPA
                  EJSCREEN
                </p>
                <Link
                  to="/equity"
                  className="text-xs text-primary hover:underline mt-2 inline-block"
                >
                  See Health Equity Scorecard →
                </Link>
              </div>
            </div>
          </CardContent>
        </Card>

        <Button asChild variant="outline">
          <Link to="/environment">
            <ArrowLeft className="mr-1.5 h-3.5 w-3.5" /> Back to Environment
          </Link>
        </Button>
      </div>
    </Layout>
  );
}
