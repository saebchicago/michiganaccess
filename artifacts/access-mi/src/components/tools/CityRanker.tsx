import { useState, useMemo } from "react";
import { motion } from "framer-motion";
import { Sliders, MapPin, Trophy } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Slider } from "@/components/ui/slider";
import { Badge } from "@/components/ui/badge";
import { Link } from "react-router-dom";
import { PROPERTY_TAX_RATES } from "@/data/michigan-taxes";
import { COUNTY_PROFILES } from "@/data/michigan-county-profiles";
import { METHODOLOGY_CITY_RANKER_HREF } from "@/config/modeledMethods";
import { IntegrityBadge } from "@/components/chna/IntegrityBadge";

interface CityScore { city: string; county: string; score: number; bestFor: string[]; dimensions: Record<string, number>; }

const WEIGHTS_DEFAULT = { affordability: 50, health: 50 };
const TOP_N = 25;

/** Null when a county input is missing; no default is substituted. */
function getHealthScore(county: string): number | null {
  const p = COUNTY_PROFILES[county];
  const u = parseFloat(p?.healthHighlights[0]?.value ?? "");
  const food = parseFloat(p?.healthHighlights[2]?.value ?? "");
  if (Number.isNaN(u) || Number.isNaN(food)) return null;
  return Math.max(0, Math.min(100, 100 - (u * 4 + food * 1.5)));
}

function rankCities(weights: typeof WEIGHTS_DEFAULT): CityScore[] {
  const totalWeight = weights.affordability + weights.health;
  if (totalWeight === 0) return [];

  return Object.entries(PROPERTY_TAX_RATES).flatMap(([city, data]) => {
    const afford = Math.max(0, 100 - (data.millageRate / 70 * 100));
    const health = getHealthScore(data.county);
    // A city with no county health figure is not ranked.
    if (health === null) return [];

    const wSum = (
      afford * weights.affordability +
      health * weights.health
    ) / totalWeight;

    const dims = [
      { label: "Affordability", val: afford },
      { label: "Health", val: health },
    ].sort((a, b) => b.val - a.val);

    const bestFor = dims.slice(0, 2).map((d) => d.label);

    return {
      city,
      county: data.county,
      score: Math.round(wSum),
      bestFor,
      dimensions: { Affordability: afford, Health: health },
    };
  }).sort((a, b) => b.score - a.score);
}

export default function CityRanker() {
  const [weights, setWeights] = useState(WEIGHTS_DEFAULT);
  const ranked = useMemo(() => rankCities(weights), [weights]);

  const updateWeight = (key: keyof typeof WEIGHTS_DEFAULT, val: number[]) => {
    setWeights((prev) => ({ ...prev, [key]: val[0] }));
  };

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="flex items-center gap-2 text-base">
          <Sliders className="h-5 w-5 text-primary" /> Pick Your Priorities
        </CardTitle>
        <IntegrityBadge
          label="MODELED"
          source="AccessMI score from property tax millage and County Health Rankings 2025"
          method="An AccessMI score, not a measurement: affordability is 100 minus millage as a share of 70 mills; health is 100 minus four times the county uninsured rate and 1.5 times food insecurity. Your sliders set the weights."
          methodHref={METHODOLOGY_CITY_RANKER_HREF}
                hoverOpen
        />
      </CardHeader>
      <CardContent className="space-y-4">
        {(["affordability", "health"] as const).map((key) => (
          <div key={key} className="flex items-center gap-3">
            <span className="text-xs text-muted-foreground w-24 capitalize">{key}</span>
            <Slider value={[weights[key]]} onValueChange={(v) => updateWeight(key, v)} max={100} step={5} className="flex-1" />
            <span className="text-xs text-foreground w-8 text-right">{weights[key]}</span>
          </div>
        ))}

        <div className="space-y-1.5 mt-4">
          {ranked.slice(0, TOP_N).map((c, i) => (
            <motion.div key={c.city} layout initial={{ opacity: 0, x: -8 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: i * 0.02 }}>
              <Link to={`/county/${c.county.toLowerCase().replace(/\s+/g, "-")}`} className="flex items-center gap-2 rounded-lg border border-border p-2 min-h-[44px] hover:bg-muted/50 transition-colors">
                <span className="text-xs font-bold text-muted-foreground w-5 text-right">#{i + 1}</span>
                {i === 0 && <Trophy className="h-3 w-3 text-michigan-gold-deep" />}
                <span className="text-xs font-medium text-foreground flex-1">
                  {c.city} <span className="text-muted-foreground font-normal">({c.county} Co.)</span>
                </span>
                <div className="hidden sm:flex gap-1">
                  {c.bestFor.map((b) => (
                    <Badge key={b} variant="outline" className="text-[8px]">{b}</Badge>
                  ))}
                </div>
                <span className="text-xs font-bold text-primary w-8 text-right">{c.score}</span>
              </Link>
            </motion.div>
          ))}
        </div>

        <p className="text-[9px] text-muted-foreground">
          Scores combine property tax millage rates and County Health Rankings health measures
          across {Object.keys(PROPERTY_TAX_RATES).length} Michigan cities; top {TOP_N} shown. Schools,
          safety and environment are not available: their county figures could not be reproduced
          from a source.
        </p>
      </CardContent>
    </Card>
  );
}
