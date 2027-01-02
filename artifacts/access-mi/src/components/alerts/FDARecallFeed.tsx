import { useEffect, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { AlertTriangle, ExternalLink, Info, Loader2 } from "lucide-react";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import {
  RecallRow,
  countLine,
  fetchRecalls,
  type Recall,
} from "@/components/alerts/recalls";

// openFDA's `state` is the recalling firm's address. `distribution_pattern` is
// free text filed by the firm, so both are searched.
const API = "https://api.fda.gov/food/enforcement.json?search=";
const NAMED = 'distribution_pattern:("Michigan"+"MI")';
const FIRM = 'state:"MI"';
const MICHIGAN = `(${NAMED}+${FIRM})`;
const NATIONWIDE_PHRASES = [
  "nationwide",
  "nation wide",
  "nationally",
  "throughout the U.S.",
  "throughout the US",
  "throughout the USA",
  "throughout the United States",
  "across the country",
  "all 50 states",
];

const LIST_URL = `${API}status:"Ongoing"+AND+${MICHIGAN}&limit=1000&sort=report_date:desc`;
const EMPTY_CHECKS = [NAMED, FIRM].map((q) => `${API}${q}&count=status.exact`);
const NATIONWIDE_URL = `${API}status:"Ongoing"+AND+distribution_pattern:(${NATIONWIDE_PHRASES.map(
  (p) => `"${p}"`,
).join("+")})+AND+NOT+${MICHIGAN}&limit=1`;

const NAMES_MICHIGAN = /(^|[^a-z0-9])(michigan|mi)($|[^a-z0-9])/i;

export function inclusionReasons(r: Recall) {
  return [
    NAMES_MICHIGAN.test(r.distribution) && "Distribution names Michigan",
    r.state === "MI" && "Michigan-based firm",
  ].filter((reason): reason is string => !!reason);
}

async function fetchNationwideCount() {
  const res = await fetch(NATIONWIDE_URL, {
    signal: AbortSignal.timeout(10_000),
  });
  if (!res.ok) throw new Error(`openFDA request failed: ${res.status}`);
  const total = (await res.json())?.meta?.results?.total;
  if (typeof total !== "number") throw new Error("openFDA sent no total");
  return total;
}

const TITLE = "Ongoing FDA Food Recalls Tied to Michigan";
const PAGE = 8;
const ENFORCEMENT_REPORT =
  "https://www.accessdata.fda.gov/scripts/ires/index.cfm";
const ALL_RECALLS =
  "https://www.fda.gov/safety/recalls-market-withdrawals-safety-alerts";

export default function FDARecallFeed() {
  const [visible, setVisible] = useState(PAGE);
  // "Show more" can remove its own button, so focus moves to the first new row.
  const list = useRef<HTMLUListElement>(null);
  const focusRow = useRef<number | null>(null);
  useEffect(() => {
    if (focusRow.current === null) return;
    (list.current?.children[focusRow.current] as HTMLElement | undefined)?.focus();
    focusRow.current = null;
  }, [visible]);
  const { data, isLoading, isError } = useQuery({
    queryKey: ["fda-food-recalls-michigan"],
    queryFn: () => fetchRecalls(LIST_URL, EMPTY_CHECKS),
    staleTime: 6 * 60 * 60 * 1000,
  });
  const nationwide = useQuery({
    queryKey: ["fda-food-recalls-nationwide-count"],
    queryFn: fetchNationwideCount,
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
              href={ALL_RECALLS}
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
  const shown = recalls.slice(0, visible);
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
            <p className="text-xs text-muted-foreground" aria-live="polite">
              {countLine(shown.length, total)}
            </p>
            <ul ref={list} className="space-y-2">
              {shown.map((r) => (
                <RecallRow
                  key={r.recallNumber}
                  recall={r}
                  type="food"
                  reasons={inclusionReasons(r)}
                />
              ))}
            </ul>
            {recalls.length > shown.length && (
              <button
                type="button"
                onClick={() => {
                  focusRow.current = shown.length;
                  setVisible(visible + PAGE);
                }}
                className="text-xs text-primary underline py-1"
              >
                Show {Math.min(PAGE, recalls.length - shown.length)} more
                recalls
              </button>
            )}
          </>
        ) : (
          <p className="text-xs text-muted-foreground text-center py-4">
            No ongoing food recalls naming Michigan, or by Michigan-based firms,
            in openFDA right now.
          </p>
        )}
        <p className="text-xs text-foreground">
          {nationwide.isLoading
            ? "Checking nationwide recalls..."
            : nationwide.isError || nationwide.data === undefined
              ? "The count of nationwide recalls is not available right now."
              : `Not listed above: ${nationwide.data.toLocaleString()} other ongoing food recall(s) described as distributed nationwide without naming Michigan.`}{" "}
          <a
            href={ENFORCEMENT_REPORT}
            target="_blank"
            rel="noopener noreferrer"
            className="text-primary underline"
          >
            Search the FDA Enforcement Report
          </a>
        </p>
        <p className="text-[11px] text-muted-foreground">
          Source: FDA openFDA food enforcement reports with status "Ongoing". A
          recall is listed if its distribution text names Michigan or MI, or the
          recalling firm's address is in Michigan (that product may not have been
          sold here). Distribution is free text filed by the firm, so a recall
          that reached Michigan can be missed when that text does not name
          Michigan, for example online sales or "nationwide" wording. Status is as
          openFDA lists it and may not reflect later changes. Newest FDA report
          date first.
        </p>
        <a
          href={ALL_RECALLS}
          target="_blank"
          rel="noopener noreferrer"
          className="text-[11px] text-primary underline inline-flex items-center gap-0.5"
        >
          FDA recalls page{" "}
          <ExternalLink className="h-2.5 w-2.5" />
        </a>
      </CardContent>
    </Card>
  );
}
