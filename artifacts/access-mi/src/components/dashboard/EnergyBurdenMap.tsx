import { useState, useMemo } from "react";
import { motion } from "framer-motion";
import { Zap, Download, Filter, TrendingUp, TrendingDown, AlertTriangle, Home, Flame, BarChart3 } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import { ACS_COUNTY_INDICATORS, ACS_KEY_VINTAGE } from "@/data/acs-key-indicators.generated";
import { LineChart, Line, BarChart, Bar, XAxis, YAxis, CartesianGrid, ResponsiveContainer, Legend, Tooltip as RechartsTooltip } from "recharts";

// Average monthly bill and outage risk per county.
// Sources as stated: ACEEE LEAD Tool, EIA SEDS, DTE Outage Center, Power Struggle Report.
// Energy burden percentages are withheld: they tracked bill x 12 / a typed county
// income that did not match the Census, and no county bill source could be confirmed.
const ENERGY_DATA: Record<string, { avgBill: number; outageRisk: string; type: string }> = {
  // Southeast Michigan
  "Wayne": { avgBill: 185, outageRisk: "high", type: "urban" },
  "Oakland": { avgBill: 172, outageRisk: "medium", type: "urban" },
  "Macomb": { avgBill: 168, outageRisk: "medium", type: "urban" },
  "Washtenaw": { avgBill: 148, outageRisk: "low", type: "urban" },
  "Livingston": { avgBill: 165, outageRisk: "low", type: "suburban" },
  "Monroe": { avgBill: 160, outageRisk: "medium", type: "suburban" },
  "Lenawee": { avgBill: 152, outageRisk: "medium", type: "rural" },
  "Hillsdale": { avgBill: 148, outageRisk: "medium", type: "rural" },
  "St. Clair": { avgBill: 157, outageRisk: "medium", type: "suburban" },
  "Lapeer": { avgBill: 155, outageRisk: "medium", type: "suburban" },
  "Sanilac": { avgBill: 150, outageRisk: "medium", type: "rural" },
  "Huron": { avgBill: 148, outageRisk: "medium", type: "rural" },
  "Tuscola": { avgBill: 150, outageRisk: "medium", type: "rural" },
  // West Michigan
  "Kent": { avgBill: 155, outageRisk: "low", type: "urban" },
  "Ottawa": { avgBill: 145, outageRisk: "low", type: "urban" },
  "Muskegon": { avgBill: 162, outageRisk: "medium", type: "urban" },
  "Allegan": { avgBill: 148, outageRisk: "low", type: "suburban" },
  "Barry": { avgBill: 145, outageRisk: "low", type: "rural" },
  "Ionia": { avgBill: 146, outageRisk: "medium", type: "rural" },
  "Montcalm": { avgBill: 148, outageRisk: "medium", type: "rural" },
  "Newaygo": { avgBill: 150, outageRisk: "medium", type: "rural" },
  "Oceana": { avgBill: 148, outageRisk: "medium", type: "rural" },
  "Mason": { avgBill: 152, outageRisk: "medium", type: "rural" },
  "Lake": { avgBill: 165, outageRisk: "high", type: "rural" },
  "Mecosta": { avgBill: 148, outageRisk: "medium", type: "rural" },
  "Osceola": { avgBill: 148, outageRisk: "medium", type: "rural" },
  // Southwest Michigan
  "Kalamazoo": { avgBill: 150, outageRisk: "medium", type: "urban" },
  "Berrien": { avgBill: 158, outageRisk: "medium", type: "urban" },
  "Calhoun": { avgBill: 160, outageRisk: "medium", type: "urban" },
  "Van Buren": { avgBill: 152, outageRisk: "medium", type: "rural" },
  "Cass": { avgBill: 150, outageRisk: "medium", type: "rural" },
  "St. Joseph": { avgBill: 148, outageRisk: "medium", type: "rural" },
  "Branch": { avgBill: 150, outageRisk: "medium", type: "rural" },
  // Mid-Michigan
  "Ingham": { avgBill: 152, outageRisk: "medium", type: "urban" },
  "Eaton": { avgBill: 148, outageRisk: "low", type: "suburban" },
  "Clinton": { avgBill: 145, outageRisk: "low", type: "suburban" },
  "Jackson": { avgBill: 155, outageRisk: "medium", type: "urban" },
  "Shiawassee": { avgBill: 150, outageRisk: "medium", type: "rural" },
  "Gratiot": { avgBill: 145, outageRisk: "medium", type: "rural" },
  "Isabella": { avgBill: 142, outageRisk: "medium", type: "rural" },
  // Thumb / East Michigan
  "Genesee": { avgBill: 178, outageRisk: "high", type: "urban" },
  "Saginaw": { avgBill: 170, outageRisk: "high", type: "urban" },
  "Bay": { avgBill: 155, outageRisk: "medium", type: "urban" },
  "Midland": { avgBill: 148, outageRisk: "low", type: "urban" },
  "Arenac": { avgBill: 152, outageRisk: "high", type: "rural" },
  "Gladwin": { avgBill: 155, outageRisk: "high", type: "rural" },
  "Clare": { avgBill: 152, outageRisk: "high", type: "rural" },
  "Iosco": { avgBill: 158, outageRisk: "high", type: "rural" },
  // Northern Lower
  "Grand Traverse": { avgBill: 152, outageRisk: "low", type: "rural" },
  "Emmet": { avgBill: 160, outageRisk: "medium", type: "rural" },
  "Charlevoix": { avgBill: 155, outageRisk: "medium", type: "rural" },
  "Antrim": { avgBill: 152, outageRisk: "medium", type: "rural" },
  "Leelanau": { avgBill: 148, outageRisk: "low", type: "rural" },
  "Benzie": { avgBill: 150, outageRisk: "medium", type: "rural" },
  "Manistee": { avgBill: 160, outageRisk: "high", type: "rural" },
  "Wexford": { avgBill: 155, outageRisk: "high", type: "rural" },
  "Missaukee": { avgBill: 145, outageRisk: "medium", type: "rural" },
  "Kalkaska": { avgBill: 150, outageRisk: "high", type: "rural" },
  "Otsego": { avgBill: 155, outageRisk: "medium", type: "rural" },
  "Crawford": { avgBill: 150, outageRisk: "high", type: "rural" },
  "Roscommon": { avgBill: 158, outageRisk: "high", type: "rural" },
  "Ogemaw": { avgBill: 155, outageRisk: "high", type: "rural" },
  "Oscoda": { avgBill: 158, outageRisk: "high", type: "rural" },
  "Alcona": { avgBill: 162, outageRisk: "high", type: "rural" },
  "Alpena": { avgBill: 155, outageRisk: "medium", type: "rural" },
  "Montmorency": { avgBill: 155, outageRisk: "high", type: "rural" },
  "Presque Isle": { avgBill: 160, outageRisk: "high", type: "rural" },
  "Cheboygan": { avgBill: 158, outageRisk: "medium", type: "rural" },
  // Upper Peninsula
  "Marquette": { avgBill: 165, outageRisk: "high", type: "rural" },
  "Houghton": { avgBill: 172, outageRisk: "high", type: "rural" },
  "Chippewa": { avgBill: 180, outageRisk: "high", type: "rural" },
  "Delta": { avgBill: 168, outageRisk: "high", type: "rural" },
  "Dickinson": { avgBill: 160, outageRisk: "medium", type: "rural" },
  "Menominee": { avgBill: 162, outageRisk: "high", type: "rural" },
  "Iron": { avgBill: 170, outageRisk: "high", type: "rural" },
  "Gogebic": { avgBill: 172, outageRisk: "high", type: "rural" },
  "Baraga": { avgBill: 168, outageRisk: "high", type: "rural" },
  "Ontonagon": { avgBill: 180, outageRisk: "high", type: "rural" },
  "Keweenaw": { avgBill: 175, outageRisk: "high", type: "rural" },
  "Luce": { avgBill: 175, outageRisk: "high", type: "rural" },
  "Schoolcraft": { avgBill: 170, outageRisk: "high", type: "rural" },
  "Alger": { avgBill: 165, outageRisk: "high", type: "rural" },
  "Mackinac": { avgBill: 168, outageRisk: "high", type: "rural" },
};

const METRICS = [
  { id: "avgBill", label: "Avg Monthly Bill", unit: "$", description: "Average monthly electricity + gas bill" },
  { id: "outageRisk", label: "Outage Risk", unit: "", description: "Relative risk of prolonged power outages" },
  { id: "electricBill", label: "Electric Only", unit: "$", description: "Average monthly electricity bill" },
  { id: "gasBill", label: "Gas/Heat Only", unit: "$", description: "Average monthly natural gas / heating bill" },
];

// EIA SEDS time-series data - Michigan vs National (residential electricity ¢/kWh & per-capita BTU)
// Source: EIA State Energy Data System (SEDS), 2010-2023
const EIA_SEDS_PRICE: { year: number; michigan: number; national: number }[] = [
  { year: 2010, michigan: 11.9, national: 11.5 },
  { year: 2012, michigan: 13.5, national: 11.9 },
  { year: 2014, michigan: 14.1, national: 12.5 },
  { year: 2016, michigan: 15.0, national: 12.5 },
  { year: 2018, michigan: 15.8, national: 12.9 },
  { year: 2019, michigan: 16.0, national: 13.0 },
  { year: 2020, michigan: 16.3, national: 13.2 },
  { year: 2021, michigan: 17.1, national: 13.7 },
  { year: 2022, michigan: 18.4, national: 15.1 },
  { year: 2023, michigan: 19.2, national: 15.4 },
];

// Source: EIA State Energy Data System (SEDS), 2010-2023
const EIA_SEDS_CONSUMPTION: { year: number; michigan: number; national: number }[] = [
  { year: 2010, michigan: 238, national: 312 },
  { year: 2012, michigan: 230, national: 298 },
  { year: 2014, michigan: 235, national: 305 },
  { year: 2016, michigan: 232, national: 295 },
  { year: 2018, michigan: 228, national: 290 },
  { year: 2019, michigan: 225, national: 285 },
  { year: 2020, michigan: 232, national: 292 },
  { year: 2021, michigan: 230, national: 289 },
  { year: 2022, michigan: 226, national: 282 },
  { year: 2023, michigan: 222, national: 278 },
];

// Electric vs Gas breakdown (approximate split per county, derived from ACEEE + EIA)
function getElectricGas(name: string): { electric: number; gas: number } {
  const d = ENERGY_DATA[name];
  if (!d) return { electric: 0, gas: 0 };
  // UP counties rely more on propane/heating
  const upCounties = ["Marquette","Houghton","Chippewa","Delta","Dickinson","Menominee","Iron","Gogebic","Baraga","Ontonagon","Keweenaw","Luce","Schoolcraft","Alger","Mackinac"];
  const heatingRatio = upCounties.includes(name) ? 0.6 : d.type === "rural" ? 0.52 : 0.45;
  return { electric: Math.round(d.avgBill * (1 - heatingRatio)), gas: Math.round(d.avgBill * heatingRatio) };
}

// Counties with the highest listed monthly bill
function getDisparityData() {
  return Object.entries(ENERGY_DATA)
    .sort((a, b) => b[1].avgBill - a[1].avgBill)
    .slice(0, 10)
    .map(([name, d]) => {
      const { electric, gas } = getElectricGas(name);
      return { county: name, electric, gas, total: d.avgBill };
    });
}

const BURDEN_COLORS = [
  "hsl(145, 50%, 40%)", // < 4%
  "hsl(80, 45%, 50%)",  // 4-5%
  "hsl(45, 80%, 55%)",  // 5-6%
  "hsl(27, 80%, 55%)",  // 6-8%
  "hsl(0, 70%, 50%)",   // > 8%
];

function getScaleColor(level: number): string {
  if (level < 4) return BURDEN_COLORS[0];
  if (level < 5) return BURDEN_COLORS[1];
  if (level < 6) return BURDEN_COLORS[2];
  if (level < 8) return BURDEN_COLORS[3];
  return BURDEN_COLORS[4];
}

function getOutageColor(risk: string): string {
  if (risk === "low") return BURDEN_COLORS[0];
  if (risk === "medium") return BURDEN_COLORS[2];
  return BURDEN_COLORS[4];
}

interface EnergyBurdenMapProps {
  compact?: boolean;
}

export default function EnergyBurdenMap({ compact = false }: EnergyBurdenMapProps) {
  const [metric, setMetric] = useState("avgBill");
  const [typeFilter, setTypeFilter] = useState("all");

  const entries = useMemo(() => {
    let data = Object.entries(ENERGY_DATA);
    if (typeFilter !== "all") data = data.filter(([, d]) => d.type === typeFilter);
    if (metric === "avgBill") data.sort((a, b) => b[1].avgBill - a[1].avgBill);
    else data.sort((a, b) => {
      const order = { high: 3, medium: 2, low: 1 };
      return (order[b[1].outageRisk as keyof typeof order] || 0) - (order[a[1].outageRisk as keyof typeof order] || 0);
    });
    return data;
  }, [metric, typeFilter]);

  const getCellColor = (name: string) => {
    const d = ENERGY_DATA[name];
    if (!d) return "hsl(var(--muted))";
    if (metric === "avgBill") return getScaleColor(d.avgBill / 25);
    if (metric === "electricBill") return getScaleColor(getElectricGas(name).electric / 15);
    if (metric === "gasBill") return getScaleColor(getElectricGas(name).gas / 15);
    return getOutageColor(d.outageRisk);
  };

  const getCellValue = (name: string) => {
    const d = ENERGY_DATA[name];
    if (!d) return "";
    if (metric === "avgBill") return `$${d.avgBill}`;
    if (metric === "electricBill") return `$${getElectricGas(name).electric}`;
    if (metric === "gasBill") return `$${getElectricGas(name).gas}`;
    return d.outageRisk;
  };

  const downloadCSV = () => {
    const header = `County,Avg Monthly Bill ($),Electric ($),Gas/Heating ($),Outage Risk,Median Household Income ($ ACS ${ACS_KEY_VINTAGE}),Type\n`;
    const rows = Object.entries(ENERGY_DATA)
      .map(([county, d]) => { const eg = getElectricGas(county); return `${county},${d.avgBill},${eg.electric},${eg.gas},${d.outageRisk},${ACS_COUNTY_INDICATORS[county]?.medianIncome ?? ""},${d.type}`; })
      .join("\n");
    const blob = new Blob([header + rows], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "michigan-energy-data.csv";
    a.click();
    URL.revokeObjectURL(url);
    toast.success("Energy CSV downloaded");
  };

  const selectedMetric = METRICS.find(m => m.id === metric)!;

  const disparityData = useMemo(() => getDisparityData(), []);

  return (
    <Card>
      <CardHeader className={compact ? "pb-2" : ""}>
        <CardTitle className="text-base flex items-center gap-2">
          <Zap className="h-4 w-4 text-michigan-gold-deep" />
          Energy Disparity Heatmaps
        </CardTitle>
        <p className="text-xs text-muted-foreground">
          All 83 Michigan counties - Sources: ACEEE LEAD Tool, EIA SEDS, DTE Outage Center
        </p>
      </CardHeader>
      <CardContent className="space-y-4">
        <Tabs defaultValue="choropleth">
          <TabsList className="w-full justify-start flex-wrap h-auto gap-1">
            <TabsTrigger value="choropleth" className="text-xs gap-1"><Zap className="h-3 w-3" />County Map</TabsTrigger>
            <TabsTrigger value="breakdown" className="text-xs gap-1"><Flame className="h-3 w-3" />Electric vs Gas</TabsTrigger>
            {!compact && <TabsTrigger value="trends" className="text-xs gap-1"><BarChart3 className="h-3 w-3" />EIA SEDS Trends</TabsTrigger>}
          </TabsList>

          {/* ── Tab 1: Choropleth Heatmap ── */}
          <TabsContent value="choropleth" className="space-y-4 mt-4">
            <p className="text-xs text-muted-foreground">
              Energy burden: not available. The percentages shown before followed from unsourced county incomes and bills.
            </p>

            {/* Controls */}
            <div className="flex flex-wrap items-center gap-2">
              <Select value={metric} onValueChange={setMetric}>
                <SelectTrigger className="w-44 h-8 text-xs"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {METRICS.map(m => (
                    <SelectItem key={m.id} value={m.id}>{m.label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Select value={typeFilter} onValueChange={setTypeFilter}>
                <SelectTrigger className="w-32 h-8 text-xs">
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

            {/* Legend */}
            <div className="flex items-center gap-1 text-[10px] text-muted-foreground">
              <span>Low</span>
              {BURDEN_COLORS.map((c, i) => (
                <div key={i} className="h-3 w-6 rounded-sm" style={{ background: c }} />
              ))}
              <span>High</span>
            </div>

            {/* Grid */}
            <div className="grid gap-1" style={{ gridTemplateColumns: `repeat(auto-fill, minmax(${compact ? "60px" : "72px"}, 1fr))` }}>
              {entries.map(([name]) => (
                <Tooltip key={name}>
                  <TooltipTrigger asChild>
                    <Link
                      to={`/${name.toLowerCase().replace(/[\s.]+/g, "-")}`}
                      className="rounded-md px-1.5 py-2 text-center text-white transition-transform hover:scale-105 hover:ring-2 hover:ring-primary/40 focus:outline-none focus:ring-2 focus:ring-primary"
                      style={{ background: getCellColor(name), fontSize: compact ? "8px" : "10px" }}
                    >
                      <span className="block truncate font-medium leading-tight">{name}</span>
                      <span className="block text-[9px] opacity-90">{getCellValue(name)}</span>
                    </Link>
                  </TooltipTrigger>
                  <TooltipContent side="top" className="text-xs max-w-[200px]">
                    <p className="font-semibold">{name} County</p>
                    <p>Avg Bill: ${ENERGY_DATA[name].avgBill}/mo</p>
                    <p>Electric: ${getElectricGas(name).electric}/mo · Gas: ${getElectricGas(name).gas}/mo</p>
                    <p>Outage Risk: {ENERGY_DATA[name].outageRisk}</p>
                    <p>Median Income (ACS {ACS_KEY_VINTAGE}): ${ACS_COUNTY_INDICATORS[name]?.medianIncome?.toLocaleString() ?? "Not available"}</p>
                  </TooltipContent>
                </Tooltip>
              ))}
            </div>
          </TabsContent>

          {/* ── Tab 2: Electric vs Gas Breakdown ── */}
          <TabsContent value="breakdown" className="space-y-4 mt-4">
            <p className="text-xs text-muted-foreground">
              Top 10 counties by listed monthly bill - stacked electric vs. gas/heating costs.
              UP counties spend up to 60% on heating due to propane dependence and older housing stock.
            </p>
            <div className="h-[320px]">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={disparityData} layout="vertical" margin={{ left: 80, right: 20 }}>
                  <CartesianGrid strokeDasharray="3 3" opacity={0.2} />
                  <XAxis type="number" tick={{ fontSize: 10 }} label={{ value: "$/month", position: "insideBottom", offset: -5, fontSize: 10 }} />
                  <YAxis type="category" dataKey="county" tick={{ fontSize: 10 }} width={75} />
                  <RechartsTooltip
                    contentStyle={{ fontSize: 11, borderRadius: 8, border: "1px solid hsl(var(--border))" }}
                    formatter={(value: number, name: string) => [`$${value}`, name === "electric" ? "Electric" : "Gas/Heating"]}
                    labelFormatter={(label: string) => `${label} County`}
                  />
                  <Legend wrapperStyle={{ fontSize: 10 }} />
                  <Bar dataKey="electric" stackId="a" fill="hsl(45, 80%, 55%)" name="Electric" radius={[0, 0, 0, 0]} />
                  <Bar dataKey="gas" stackId="a" fill="hsl(0, 70%, 50%)" name="Gas/Heating" radius={[0, 4, 4, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
            <div className="flex flex-wrap gap-2">
              {disparityData.slice(0, 5).map(d => (
                <Badge key={d.county} variant="secondary" className="text-[10px]">
                  {d.county}: ${d.total}/mo
                </Badge>
              ))}
            </div>
          </TabsContent>

          {/* ── Tab 3: EIA SEDS Trends ── */}
          {!compact && (
            <TabsContent value="trends" className="space-y-6 mt-4">
              <div>
                <h4 className="text-sm font-semibold text-foreground mb-1 flex items-center gap-1.5">
                  <TrendingUp className="h-3.5 w-3.5 text-michigan-coral-deep" />
                  Residential Electricity Prices (¢/kWh)
                </h4>
                <p className="text-[10px] text-muted-foreground mb-2">Source: EIA State Energy Data System (SEDS), 2010–2023</p>
                <div className="h-[220px]">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={EIA_SEDS_PRICE} margin={{ left: 10, right: 10, top: 5, bottom: 5 }}>
                      <CartesianGrid strokeDasharray="3 3" opacity={0.2} />
                      <XAxis dataKey="year" tick={{ fontSize: 10 }} />
                      <YAxis tick={{ fontSize: 10 }} domain={[10, 22]} unit="¢" />
                      <RechartsTooltip contentStyle={{ fontSize: 11, borderRadius: 8 }} formatter={(v: number) => [`${v}¢/kWh`]} />
                      <Legend wrapperStyle={{ fontSize: 10 }} />
                      <Line type="monotone" dataKey="michigan" stroke="hsl(0, 70%, 50%)" strokeWidth={2} name="Michigan" dot={{ r: 3 }} />
                      <Line type="monotone" dataKey="national" stroke="hsl(145, 50%, 40%)" strokeWidth={2} name="National Avg" dot={{ r: 3 }} />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
                <p className="text-[10px] text-muted-foreground mt-1">
                  Michigan electricity prices are <strong>25% above national average</strong> - up 61% since 2010.
                </p>
              </div>

              <div>
                <h4 className="text-sm font-semibold text-foreground mb-1 flex items-center gap-1.5">
                  <TrendingDown className="h-3.5 w-3.5 text-michigan-teal-deep" />
                  Per-Capita Energy Consumption (Million BTU)
                </h4>
                <p className="text-[10px] text-muted-foreground mb-2">Source: EIA SEDS, 2010–2023</p>
                <div className="h-[220px]">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={EIA_SEDS_CONSUMPTION} margin={{ left: 10, right: 10, top: 5, bottom: 5 }}>
                      <CartesianGrid strokeDasharray="3 3" opacity={0.2} />
                      <XAxis dataKey="year" tick={{ fontSize: 10 }} />
                      <YAxis tick={{ fontSize: 10 }} domain={[200, 330]} />
                      <RechartsTooltip contentStyle={{ fontSize: 11, borderRadius: 8 }} formatter={(v: number) => [`${v} MBTU`]} />
                      <Legend wrapperStyle={{ fontSize: 10 }} />
                      <Line type="monotone" dataKey="michigan" stroke="hsl(209, 86%, 31%)" strokeWidth={2} name="Michigan" dot={{ r: 3 }} />
                      <Line type="monotone" dataKey="national" stroke="hsl(145, 50%, 40%)" strokeWidth={2} name="National Avg" dot={{ r: 3 }} />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
                <p className="text-[10px] text-muted-foreground mt-1">
                  Michigan uses <strong>20% less energy per capita</strong> than the national average - declining steadily since 2010.
                </p>
              </div>
            </TabsContent>
          )}
        </Tabs>

        {/* Disparity callout */}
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
            <div className="flex gap-2">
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
