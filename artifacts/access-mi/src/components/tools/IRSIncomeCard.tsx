import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { DollarSign } from "lucide-react";
import { IRS_ZIP_DATA } from "@/data/irs-zip-income";

interface Props {
  zip: string;
}

function Figure({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between text-xs">
      <span className="text-muted-foreground">{label}</span>
      <span className="font-semibold text-foreground">{value}</span>
    </div>
  );
}

export default function IRSIncomeCard({ zip }: Props) {
  const data = IRS_ZIP_DATA[zip];
  if (!data) return null;

  return (
    <Card className="border-michigan-blue/20">
      <CardContent className="p-4 space-y-3">
        <div className="flex items-center gap-2">
          <DollarSign className="h-4 w-4 text-michigan-blue" />
          <h4 className="text-sm font-semibold text-foreground">IRS Income Data</h4>
          <Badge variant="outline" className="text-[9px] ml-auto">{data.city}</Badge>
        </div>

        <Figure label="Average AGI" value={`$${data.avgAGI.toLocaleString()}`} />
        <Figure label="EITC Claim Rate" value={`${data.eitcPct}%`} />

        <div className="rounded-md bg-muted/50 px-3 py-2 text-xs text-foreground">
          {data.eitcPct}% of filers claim EITC - ${(data.eitcTotalAmount / 1000000).toFixed(1)}M total claimed
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-0.5">
            <p className="text-[10px] text-muted-foreground">Charitable Giving</p>
            <p className="text-sm font-semibold">{data.charitablePct}%</p>
            <p className="text-[10px] text-muted-foreground">
              avg ${data.avgCharitable.toLocaleString()}
            </p>
          </div>
          <div className="space-y-0.5">
            <p className="text-[10px] text-muted-foreground">Self-Employed</p>
            <p className="text-sm font-semibold">{data.selfEmployedPct}%</p>
          </div>
        </div>

        <p className="text-[9px] text-muted-foreground">
          Michigan comparison figures are not available: AccessMI has no recorded
          source for them.
        </p>

        <p className="text-[9px] text-muted-foreground">
          Source: IRS Statistics of Income, Tax Year 2021. irs.gov/statistics/soi-tax-stats-statistics-of-income
        </p>
      </CardContent>
    </Card>
  );
}
