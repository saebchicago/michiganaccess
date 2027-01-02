import { useQuery } from "@tanstack/react-query";
import { AlertTriangle, ExternalLink, Info, Loader2 } from "lucide-react";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import {
  RecallRow,
  countLine,
  fetchRecalls,
} from "@/components/alerts/recalls";

// `state` in openFDA is the recalling firm's address, not where the product went.
const FEED_URL =
  'https://api.fda.gov/food/enforcement.json?search=state:"MI"+AND+status:"Ongoing"&limit=8&sort=report_date:desc';

const TITLE = "Ongoing FDA Food Recalls by Michigan-Based Firms";

export default function FDARecallFeed() {
  const { data, isLoading, isError } = useQuery({
    queryKey: ["fda-food-recalls-mi"],
    queryFn: () => fetchRecalls(FEED_URL),
    staleTime: 6 * 60 * 60 * 1000,
  });

  if (isLoading) {
    return (
      <Card>
        <CardContent className="py-6 flex items-center justify-center gap-2">
          <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
          <span className="text-xs text-muted-foreground">
            Checking FDA recalls...
          </span>
        </CardContent>
      </Card>
    );
  }

  if (isError || !data) {
    return (
      <Card>
        <CardContent className="py-6 sm:pt-6 space-y-2">
          <h2 className="text-base font-semibold">{TITLE}</h2>
          <p role="status" className="text-sm text-muted-foreground">
            Recalls not available right now.{" "}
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
      className={
        hasOngoing ? "border-amber-500/20" : "border-michigan-forest/20"
      }
    >
      <CardHeader className="pb-2">
        <h2 className="text-base font-semibold leading-none tracking-tight flex items-center gap-2">
          {hasOngoing ? (
            <AlertTriangle className="h-5 w-5 shrink-0 text-amber-500" />
          ) : (
            <Info className="h-5 w-5 shrink-0 text-muted-foreground" />
          )}
          {TITLE}
        </h2>
      </CardHeader>
      <CardContent className="space-y-2">
        {recalls.length > 0 ? (
          <>
            <p className="text-xs text-muted-foreground">
              {countLine(recalls.length, total)}
            </p>
            <ul className="space-y-2">
              {recalls.map((r) => (
                <RecallRow key={r.recallNumber} recall={r} type="food" />
              ))}
            </ul>
          </>
        ) : (
          <p className="text-xs text-muted-foreground text-center py-4">
            openFDA lists no ongoing food recalls by Michigan-based firms.
          </p>
        )}
        <p className="text-[11px] text-muted-foreground">
          Source: FDA openFDA food enforcement reports. Filter: status "Ongoing"
          and recalling firm address in Michigan (state "MI"). This is not a
          list of everything sold in Michigan: recalls by firms based elsewhere
          are left out even if the product was sold here, and a listed product
          may not have been sold in Michigan. Status is as openFDA lists it and
          may not reflect later changes. Newest FDA report date first.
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
