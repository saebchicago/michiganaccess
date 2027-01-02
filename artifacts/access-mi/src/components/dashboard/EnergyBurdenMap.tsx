import { useState, useMemo } from "react";
import { Zap, Download, Filter, AlertTriangle, Home } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import { ACS_COUNTY_INDICATORS, ACS_KEY_VINTAGE } from "@/data/acs-key-indicators.generated";
import { COUNTY_PROFILES } from "@/data/michigan-county-profiles";

// The map shows one sourced layer: ACS median household income. County bills,
// electric and gas costs, outage risk and energy burden are withheld because no
// confirmed county-level source for them could be found.

/** Lowest income first, so the counties under most pressure lead the grid. */
const BANDS = [
  { under: 50_000, label: "Under $50k", color: "hsl(0, 70%, 78%)" },
  { under: 60_000, label: "$50k-60k", color: "hsl(27, 80%, 72%)" },
  { under: 70_000, label: "$60k-70k", color: "hsl(45, 80%, 66%)" },
  { under: 80_000, label: "$70k-80k", color: "hsl(80, 45%, 66%)" },
  { under: Infinity, label: "$80k or more", color: "hsl(145, 40%, 68%)" },
];

const getColor = (income: number | null) =>
  income === null ? "hsl(var(--muted))" : BANDS.find((b) => income < b.under)!.color;

const dollars = (n: number | null) => (n === null ? "Not available" : `$${n.toLocaleString()}`);

interface EnergyBurdenMapProps {
  compact?: boolean;
}

export default function EnergyBurdenMap({ compact = false }: EnergyBurdenMapProps) {
  const [typeFilter, setTypeFilter] = useState("all");

  const rows = useMemo(
    () =>
      Object.entries(ACS_COUNTY_INDICATORS)
        .map(([name, d]) => ({
          name,
          income: d.medianIncome,
          type: COUNTY_PROFILES[name]?.countyType ?? "",
        }))
        .sort((a, b) => (a.income ?? Infinity) - (b.income ?? Infinity)),
    [],
  );
  const entries = typeFilter === "all" ? rows : rows.filter((r) => r.type === typeFilter);

  const downloadCSV = () => {
    const header = `County,Median Household Income ($ ACS ${ACS_KEY_VINTAGE}),Type\n`;
    const body = [...rows]
      .sort((a, b) => a.name.localeCompare(b.name))
      .map((r) => `${r.name},${r.income ?? ""},${r.type}`)
      .join("\n");
    const blob = new Blob([header + body], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "michigan-county-income.csv";
    a.click();
    URL.revokeObjectURL(url);
    toast.success("County income CSV downloaded");
  };

  return (
    <Card>
      <CardHeader className={compact ? "pb-2" : ""}>
        <CardTitle className="text-base flex items-center gap-2">
          <Zap className="h-4 w-4 text-michigan-gold-deep" />
          Energy Context: Household Income by County
        </CardTitle>
        <p className="text-xs text-muted-foreground">
          Median household income. Source: U.S. Census Bureau ACS 5-year {ACS_KEY_VINTAGE}, table B19013.
        </p>
      </CardHeader>
      <CardContent className="space-y-4">
        <p className="text-xs text-muted-foreground">
          Energy burden, monthly bills, electric and gas costs, and outage risk: not available. No
          confirmed county-level source.
        </p>

        <div className="flex flex-wrap items-center gap-2">
          <Select value={typeFilter} onValueChange={setTypeFilter}>
            <SelectTrigger className="w-32 h-8 text-xs" aria-label="County type">
              <Filter className="mr-1 h-3 w-3" /><SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Types</SelectItem>
              <SelectItem value="urban">Urban</SelectItem>
              <SelectItem value="suburban">Suburban</SelectItem>
              <SelectItem value="rural">Rural</SelectItem>
            </SelectContent>
          </Select>
          <Button size="sm" variant="outline" className="h-8 text-xs gap-1.5 ml-auto" onClick={downloadCSV}>
            <Download className="h-3 w-3" /> CSV
          </Button>
        </div>

        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[10px] text-muted-foreground">
          {BANDS.map((b) => (
            <span key={b.label} className="inline-flex items-center gap-1">
              <span className="h-3 w-3 rounded-sm" style={{ background: b.color }} aria-hidden="true" />
              {b.label}
            </span>
          ))}
        </div>

        <div className="grid gap-1" style={{ gridTemplateColumns: `repeat(auto-fill, minmax(${compact ? "60px" : "72px"}, 1fr))` }}>
          {entries.map(({ name, income }) => (
            <Tooltip key={name}>
              <TooltipTrigger asChild>
                <Link
                  to={`/${name.toLowerCase().replace(/[\s.]+/g, "-")}`}
                  className="rounded-md px-1.5 py-2 text-center text-gray-950 transition-transform hover:scale-105 hover:ring-2 hover:ring-primary/40 focus:outline-none focus:ring-2 focus:ring-primary"
                  style={{ background: getColor(income), fontSize: compact ? "8px" : "10px" }}
                >
                  <span className="block truncate font-medium leading-tight">{name}</span>
                  <span className="block text-[9px]">
                    {income === null ? "n/a" : `$${Math.round(income / 1000)}k`}
                  </span>
                </Link>
              </TooltipTrigger>
              <TooltipContent side="top" className="text-xs max-w-[200px]">
                <p className="font-semibold">{name} County</p>
                <p>Median Income (ACS {ACS_KEY_VINTAGE}): {dollars(income)}</p>
              </TooltipContent>
            </Tooltip>
          ))}
        </div>

        {!compact && (
          <div className="rounded-lg border border-michigan-coral/20 bg-michigan-coral/5 p-4 space-y-2">
            <div className="flex items-start gap-2">
              <AlertTriangle className="h-4 w-4 text-michigan-coral-deep mt-0.5 flex-shrink-0" />
              <div>
                <p className="text-sm font-semibold text-foreground">Help with energy costs</p>
                <p className="text-xs text-muted-foreground">
                  Assistance and weatherization programs are listed below.
                </p>
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button asChild size="sm" variant="default" className="gap-1.5 text-xs">
                <Link to="/environment">
                  <Home className="h-3 w-3" /> Energy Programs & Rebates
                </Link>
              </Button>
              <Button asChild size="sm" variant="outline" className="gap-1.5 text-xs">
                <Link to="/financial-help">
                  Financial Assistance
                </Link>
              </Button>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
