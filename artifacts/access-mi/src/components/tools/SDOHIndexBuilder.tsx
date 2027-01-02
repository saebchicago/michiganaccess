import { parseProviderRatio } from "@/lib/parseRatio";
import { useState, useMemo, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { RotateCcw, Download, ChevronDown, ChevronUp, Info } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Slider } from "@/components/ui/slider";
import { COUNTY_PROFILES } from "@/data/michigan-county-profiles";
import { COUNTY_CROSS_DOMAIN, MI_STATE_AVERAGES } from "@/data/cross-domain-indicators";
import { ACS_KEY_VINTAGE } from "@/data/acs-key-indicators.generated";
import { IntegrityBadge } from "@/components/chna/IntegrityBadge";
import { METHODOLOGY_SDOH_HREF } from "@/config/modeledMethods";

interface SDOHDimension {
  key: string;
  label: string;
  description: string;
  /** Null when an input is missing; `missing` says which. */
  extract: (county: string) => number | null;
  missing: string;
}

const DIMENSIONS: SDOHDimension[] = [
  {
    key: "healthcare",
    missing: "no primary care ratio",
    label: "Healthcare Access",
    description: "Uninsured rate + PCP ratio (inverted)",
    extract: (c) => {
      const p = COUNTY_PROFILES[c];
      const cd = COUNTY_CROSS_DOMAIN[c];
      if (!p || !cd) return null;
      const uninsured = parseFloat(p.healthHighlights[0]?.value ?? "");
      const pcp = parseProviderRatio(p.healthHighlights[1]?.value);
      if (Number.isNaN(uninsured)) return null;
      if (pcp === null) return null;
      // Higher uninsured = worse; higher PCP ratio = worse
      return Math.min(100, (uninsured / 12) * 50 + (pcp / 8000) * 50);
    },
  },
  {
    key: "economic",
    missing: "no poverty rate",
    label: "Economic Stress",
    description: "Poverty rate",
    extract: (c) => {
      const cd = COUNTY_CROSS_DOMAIN[c];
      if (!cd) return null;
      return Math.min(100, (cd.povertyRate! / 30) * 100);
    },
  },
  {
    key: "housing",
    missing: "no rent or income figure",
    label: "Housing Instability",
    description: "Rent burden + affordability gap",
    extract: (c) => {
      const cd = COUNTY_CROSS_DOMAIN[c];
      if (!cd) return null;
      const rentBurden = cd.rentBurden!;
      const income = cd.medianIncome!;
      const rent = cd.medianRent!;
      const ratio = (rent * 12) / income;
      return Math.min(100, (rentBurden / 60) * 50 + (ratio / 0.5) * 50);
    },
  },
  {
    key: "food",
    missing: "no food insecurity rate",
    label: "Food Security",
    description: "Food insecurity rate + vehicle access",
    extract: (c) => {
      const p = COUNTY_PROFILES[c];
      const cd = COUNTY_CROSS_DOMAIN[c];
      if (!p || !cd) return null;
      const food = parseFloat(p.healthHighlights[2]?.value ?? "");
      if (Number.isNaN(food)) return null;
      const vehicle = cd.vehicleAccess!;
      return Math.min(100, (food / 22) * 60 + ((100 - vehicle) / 20) * 40);
    },
  },
  {
    key: "transportation",
    missing: "no commute or vehicle figure",
    label: "Transportation",
    description: "Commute time + vehicle access gap",
    extract: (c) => {
      const cd = COUNTY_CROSS_DOMAIN[c];
      if (!cd) return null;
      const commute = cd.commuteTime!;
      const vehicle = cd.vehicleAccess!;
      return Math.min(100, (commute / 40) * 50 + ((100 - vehicle) / 20) * 50);
    },
  },
];

const DEFAULT_WEIGHTS = [20, 20, 20, 20, 20]; // sums to 100
const QUINTILE_COLORS = [
  "bg-green-600",
  "bg-green-400",
  "bg-yellow-400",
  "bg-orange-500",
  "bg-red-600",
];
const QUINTILE_LABELS = ["Low Vulnerability", "Below Average", "Moderate", "Above Average", "High Vulnerability"];

function normalize(weights: number[]): number[] {
  const sum = weights.reduce((a, b) => a + b, 0);
  if (sum === 0) return weights.map(() => Math.round(100 / weights.length));
  return weights.map((w) => Math.round((w / sum) * 100));
}

export default function SDOHIndexBuilder() {
  const [weights, setWeights] = useState<number[]>([...DEFAULT_WEIGHTS]);
  const [expandedCounty, setExpandedCounty] = useState<string | null>(null);

  const normalizedWeights = useMemo(() => normalize(weights), [weights]);

  const handleWeightChange = useCallback(
    (index: number, val: number[]) => {
      const next = [...weights];
      next[index] = val[0];
      setWeights(next);
    },
    [weights],
  );

  const { rankings, unranked } = useMemo(() => {
    const ranked: { county: string; composite: number; scores: number[] }[] = [];
    const left: { county: string; reason: string }[] = [];
    for (const county of Object.keys(COUNTY_PROFILES)) {
      const scores = DIMENSIONS.map((d) => d.extract(county));
      // A county missing an input that carries weight is left unranked.
      const gap = DIMENSIONS.find((_, i) => scores[i] === null && normalizedWeights[i] > 0);
      if (gap) {
        left.push({ county, reason: gap.missing });
        continue;
      }
      const composite = scores.reduce<number>((sum, s, i) => sum + (s ?? 0) * (normalizedWeights[i] / 100), 0);
      ranked.push({ county, composite: Math.round(composite * 10) / 10, scores: scores.map((s) => s ?? 0) });
    }
    ranked.sort((a, b) => b.composite - a.composite);
    return { rankings: ranked, unranked: left };
  }, [normalizedWeights]);

  const maxScore = rankings[0]?.composite || 100;

  const getQuintile = (rank: number, total: number) => {
    const pct = rank / total;
    if (pct <= 0.2) return 4;
    if (pct <= 0.4) return 3;
    if (pct <= 0.6) return 2;
    if (pct <= 0.8) return 1;
    return 0;
  };

  const exportCSV = () => {
    const header = ["Rank", "County", "Composite Score", ...DIMENSIONS.map((d) => d.label)].join(",");
    const rows = rankings.map((r, i) => [i + 1, r.county, r.composite, ...r.scores.map((s) => s.toFixed(1))].join(","));
    const notRanked = unranked.map((u) => ["Not ranked", u.county, u.reason].join(","));
    const csv = [header, ...rows, ...notRanked].join("\n");
    const blob = new Blob([csv], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "sdoh-vulnerability-index.csv";
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <Card className="border-primary/20">
      <CardHeader>
        <div className="flex items-center justify-between flex-wrap gap-2">
          <div>
            <CardTitle className="text-lg flex items-center gap-2">
              SDOH Vulnerability Index Builder
              <Badge variant="outline" className="text-[10px]">Interactive</Badge>
              <IntegrityBadge
                label="MODELED"
                source="AccessMI composite of Census ACS and County Health Rankings county figures"
                vintage={ACS_KEY_VINTAGE}
                method="An AccessMI index, not a measurement: each dimension rescales county figures to 0-100 against fixed caps AccessMI chose, then your slider weights combine them."
                methodHref={METHODOLOGY_SDOH_HREF}
                hoverOpen
              />
            </CardTitle>
            <p className="text-xs text-muted-foreground mt-1">
              Adjust dimension weights to build a custom vulnerability index for Michigan counties.
            </p>
          </div>
          <div className="flex gap-2">
            <Button size="sm" variant="outline" onClick={() => setWeights([...DEFAULT_WEIGHTS])}>
              <RotateCcw className="h-3 w-3 mr-1" /> Reset
            </Button>
            <Button size="sm" variant="outline" onClick={exportCSV}>
              <Download className="h-3 w-3 mr-1" /> Export CSV
            </Button>
          </div>
        </div>
      </CardHeader>
      <CardContent className="space-y-6">
        {/* Weight Sliders */}
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {DIMENSIONS.map((dim, i) => (
            <div key={dim.key} className="space-y-1.5 p-3 rounded-lg bg-muted/50">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold">{dim.label}</span>
                <span className="text-xs font-bold text-primary tabular-nums">{normalizedWeights[i]}%</span>
              </div>
              <Slider
                value={[weights[i]]}
                onValueChange={(v) => handleWeightChange(i, v)}
                aria-label={`${dim.label} weight`}
                min={0}
                max={50}
                step={1}
                className="w-full"
              />
              <p className="text-[10px] text-muted-foreground">{dim.description}</p>
            </div>
          ))}
        </div>

        {/* Rankings */}
        <div>
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-bold">County Rankings</h3>
            <div className="flex gap-2 flex-wrap">
              {QUINTILE_LABELS.map((label, i) => (
                <div key={label} className="flex items-center gap-1">
                  <span className={`h-2.5 w-2.5 rounded-sm ${QUINTILE_COLORS[i]}`} />
                  <span className="text-[9px] text-muted-foreground">{label}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="space-y-0.5 max-h-[500px] overflow-y-auto pr-1">
            {rankings.map((r, idx) => {
              const quintile = getQuintile(idx + 1, rankings.length);
              const isExpanded = expandedCounty === r.county;
              return (
                <div key={r.county}>
                  <motion.button
                    className="w-full flex items-center gap-2 py-1.5 px-2 rounded hover:bg-muted/50 transition-colors text-left"
                    onClick={() => setExpandedCounty(isExpanded ? null : r.county)}
                    layout
                  >
                    <span className="text-[10px] text-muted-foreground w-6 text-right tabular-nums">{idx + 1}</span>
                    <span className="text-xs font-medium flex-1 min-w-0 truncate">{r.county}</span>
                    <div className="flex-1 h-4 bg-muted rounded overflow-hidden">
                      <motion.div
                        className={`h-full rounded ${QUINTILE_COLORS[quintile]}`}
                        initial={{ width: 0 }}
                        animate={{ width: `${(r.composite / maxScore) * 100}%` }}
                        transition={{ duration: 0.4, delay: idx * 0.005 }}
                      />
                    </div>
                    <span className="text-[10px] font-mono text-muted-foreground w-10 text-right tabular-nums">
                      {r.composite}
                    </span>
                    {isExpanded ? (
                      <ChevronUp className="h-3 w-3 text-muted-foreground shrink-0" />
                    ) : (
                      <ChevronDown className="h-3 w-3 text-muted-foreground shrink-0" />
                    )}
                  </motion.button>

                  <AnimatePresence>
                    {isExpanded && (
                      <motion.div
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: "auto", opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        className="overflow-hidden"
                      >
                        <div className="ml-8 mr-2 mb-2 p-3 rounded-lg bg-muted/30 border border-border/50 space-y-1.5">
                          {DIMENSIONS.map((dim, di) => (
                            <div key={dim.key} className="flex items-center gap-2">
                              <span className="text-[10px] text-muted-foreground w-28 shrink-0">{dim.label}</span>
                              <div className="flex-1 h-2.5 bg-muted rounded overflow-hidden">
                                <div
                                  className="h-full rounded bg-primary/70"
                                  style={{ width: `${r.scores[di]}%` }}
                                />
                              </div>
                              <span className="text-[10px] font-mono w-8 text-right">{r.scores[di].toFixed(0)}</span>
                            </div>
                          ))}
                          <p className="text-[10px] text-muted-foreground pt-1">
                            Pop: {(COUNTY_PROFILES[r.county]?.population || 0).toLocaleString()} |
                            Type: {COUNTY_PROFILES[r.county]?.countyType || "unknown"}
                          </p>
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              );
            })}
          </div>
        </div>

        {unranked.map((u) => (
          <p key={u.county} className="text-xs text-muted-foreground">
            {u.county}: not ranked, {u.reason}.
          </p>
        ))}

        <div className="flex items-start gap-2 p-3 rounded-lg bg-muted/30 border border-border/50">
          <Info className="h-4 w-4 text-muted-foreground shrink-0 mt-0.5" />
          <p className="text-[10px] text-muted-foreground leading-relaxed">
            <strong>Illustrative composite</strong> - Census ACS 5-year {ACS_KEY_VINTAGE} and County Health
            Rankings 2025. Social isolation (high school graduation) and unemployment are not available
            and are left out. Weights auto-normalize to 100%. This tool is for exploratory analysis; it
            does not represent an official index.
          </p>
        </div>
      </CardContent>
    </Card>
  );
}
