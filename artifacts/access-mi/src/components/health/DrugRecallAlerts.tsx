import { AlertTriangle, ExternalLink, Info, Loader2 } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { RecallRow, countLine } from "@/components/alerts/recalls";
import { useDrugRecalls } from "@/hooks/useDrugRecalls";

export default function DrugRecallAlerts() {
  const { data, isLoading, isError } = useDrugRecalls();

  if (isLoading) {
    return (
      <Card>
        <CardContent className="py-8 flex items-center justify-center gap-2">
          <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
          <span className="text-sm text-muted-foreground">
            Checking FDA recalls...
          </span>
        </CardContent>
      </Card>
    );
  }

  if (isError || !data) {
    return (
      <Card>
        <CardContent className="py-6 sm:pt-6">
          <p role="status" className="text-sm text-muted-foreground">
            Drug recalls not available right now.{" "}
            <a
              href="https://www.fda.gov/safety/recalls-market-withdrawals-safety-alerts"
              target="_blank"
              rel="noopener noreferrer"
              className="text-primary underline"
            >
              Check FDA recalls
            </a>
          </p>
        </CardContent>
      </Card>
    );
  }

  const { recalls, total } = data;
  const hasOngoing = recalls.some((r) => r.status === "Ongoing");

  return (
    <Card
      className={hasOngoing ? "border-red-600/20" : "border-michigan-forest/20"}
    >
      <CardHeader className="pb-2">
        <CardTitle className="flex items-center gap-2 text-base">
          {hasOngoing ? (
            <AlertTriangle className="h-5 w-5 shrink-0 text-red-600" />
          ) : (
            <Info className="h-5 w-5 shrink-0 text-muted-foreground" />
          )}
          Ongoing FDA Class I Drug Recalls
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        {recalls.length > 0 ? (
          <>
            <p className="text-xs text-muted-foreground">
              {countLine(recalls.length, total)}
            </p>
            <ul className="space-y-2">
              {recalls.map((recall) => (
                <RecallRow
                  key={recall.recallNumber}
                  recall={recall}
                  type="drug"
                />
              ))}
            </ul>
          </>
        ) : (
          <p className="text-sm text-muted-foreground">
            No ongoing Class I drug recalls in openFDA right now.
          </p>
        )}

        <p className="text-[11px] text-muted-foreground">
          Source: FDA openFDA drug enforcement reports. Filter: status "Ongoing"
          and Class I, all states (not limited to Michigan). Status is as
          openFDA lists it and may not reflect later changes. Newest FDA report
          date first.
        </p>
        <a
          href="https://www.fda.gov/safety/recalls-market-withdrawals-safety-alerts"
          target="_blank"
          rel="noopener noreferrer"
          className="text-[11px] text-primary underline inline-flex items-center gap-0.5"
        >
          All FDA Recalls <ExternalLink className="h-2.5 w-2.5" />
        </a>
      </CardContent>
    </Card>
  );
}
