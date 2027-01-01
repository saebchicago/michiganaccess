import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { DollarSign } from "lucide-react";
import { IrsBase, IrsLabel } from "@/components/zip/IrsNotes";
import { IRS_MEAN_NOTE } from "@/config/modeledMethods";
import { IRS_ZIP_DATA, IRS_SOI_VINTAGE, MI_IRS_STATE } from "@/data/irs-zip-income";

interface Props {
  zip: string;
}

function Figure({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between gap-2 text-xs">
      <span className="flex items-center gap-1.5 flex-wrap text-muted-foreground">
        {label} <IrsLabel />
      </span>
      <span className="text-right font-semibold text-foreground">{value}</span>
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

        <Figure label="Average AGI" value={`$${data.avgAGI.toLocaleString()} (MI $${MI_IRS_STATE.avgAGI.toLocaleString()})`} />
        <IrsBase count={data.totalReturns} />
        <Figure label="EITC Claim Rate" value={`${data.eitcPct}% (MI ${MI_IRS_STATE.eitcPct}%)`} />

        <div className="rounded-md bg-muted/50 px-3 py-2 text-xs text-foreground">
          {data.eitcPct}% of filers claim EITC - ${(data.eitcTotalAmount / 1000000).toFixed(1)}M total claimed
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-0.5">
            <p className="text-[10px] text-muted-foreground">Itemized Charitable Giving</p>
            <p className="text-sm font-semibold">{data.charitablePct}% <IrsLabel /></p>
            <p className="text-[10px] text-muted-foreground">
              avg ${data.avgCharitable.toLocaleString()} (MI ${MI_IRS_STATE.avgCharitable.toLocaleString()})
            </p>
            <IrsBase count={data.charitableReturns} kind="itemizing returns" />
          </div>
          <div className="space-y-0.5">
            <p className="text-[10px] text-muted-foreground">Self-Employed</p>
            <p className="text-sm font-semibold">{data.selfEmployedPct}% <IrsLabel /></p>
            <p className="text-[10px] text-muted-foreground">
              MI {MI_IRS_STATE.selfEmployedPct}%
            </p>
          </div>
        </div>

        <p className="text-[10px] text-muted-foreground">{IRS_MEAN_NOTE}</p>
        <p className="text-[9px] text-muted-foreground">
          Source: IRS SOI ZIP Code Data, {IRS_SOI_VINTAGE}. Rates and averages are
          computed by AccessMI.
        </p>
      </CardContent>
    </Card>
  );
}
