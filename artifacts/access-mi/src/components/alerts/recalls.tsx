// Shared by the food and drug recall cards, which read openFDA enforcement reports.
// Status and class wording follows FDA's "Enforcement Report Information and
// Definitions" page.
import { AlertTriangle, ExternalLink } from "lucide-react";
import { Badge } from "@/components/ui/badge";

export interface Recall {
  recallNumber: string;
  status: string;
  classification: string;
  productDescription: string;
  reason: string;
  recallingFirm: string;
  city: string;
  state: string;
  distribution: string;
  initiationDate: string;
  reportDate: string;
}

export interface RecallList {
  recalls: Recall[];
  /** openFDA meta.results.total: every record matching the query, not the page. */
  total?: number;
}

const STATUS_WORDS: Record<string, string> = {
  Ongoing: "recall in progress",
  Completed: "product retrieved or corrected",
  Terminated: "FDA has ended the recall",
};

const CLASS_WORDS: Record<string, string> = {
  "Class I": "reasonable probability of serious health harm or death",
  "Class II":
    "may cause temporary or reversible health harm; serious harm is remote",
  "Class III": "not likely to cause health harm",
};

const CLASS_COLORS: Record<string, string> = {
  "Class I": "bg-red-600 text-white",
  "Class II": "bg-amber-500 text-black",
  "Class III": "bg-gray-400 text-black",
};

export async function fetchRecalls(url: string): Promise<RecallList> {
  // Failures throw: an empty list must only ever mean openFDA answered with none.
  const res = await fetch(url, { signal: AbortSignal.timeout(10_000) });
  if (!res.ok) throw new Error(`openFDA request failed: ${res.status}`);
  const data = await res.json();
  if (!Array.isArray(data?.results))
    throw new Error("openFDA response had no recall list");
  return {
    total: data.meta?.results?.total,
    recalls: data.results.map((r: any) => ({
      recallNumber: r.recall_number || "",
      status: r.status || "",
      classification: r.classification || "",
      productDescription: (r.product_description || "").substring(0, 200),
      reason: r.reason_for_recall || "",
      recallingFirm: r.recalling_firm || "",
      city: r.city || "",
      state: r.state || "",
      distribution: r.distribution_pattern || "",
      initiationDate: r.recall_initiation_date || "",
      reportDate: r.report_date || "",
    })),
  };
}

export function countLine(shown: number, total?: number) {
  if (total === undefined) return `Showing ${shown}.`;
  return total > shown
    ? `Showing the ${shown} most recently reported of ${total}.`
    : `Showing all ${total}.`;
}

function formatDate(raw: string) {
  if (raw.length !== 8) return raw || "not listed";
  return `${raw.substring(4, 6)}/${raw.substring(6, 8)}/${raw.substring(0, 4)}`;
}

export function RecallRow({
  recall: r,
  type,
}: {
  recall: Recall;
  type: "food" | "drug";
}) {
  // Only a recall still in progress gets the warning treatment.
  const ongoing = r.status === "Ongoing";
  const firm = [r.recallingFirm, r.city, r.state].filter(Boolean).join(", ");
  return (
    <li className="rounded-lg border border-border p-3 space-y-1.5 break-words">
      <div className="flex flex-wrap items-center gap-2">
        <span className="flex items-center gap-1 text-xs font-semibold text-foreground">
          {ongoing && (
            <AlertTriangle
              aria-hidden="true"
              className="h-3.5 w-3.5 text-amber-500"
            />
          )}
          Status: {r.status || "not listed"}
          {STATUS_WORDS[r.status] ? ` (${STATUS_WORDS[r.status]})` : ""}
        </span>
        <Badge
          className={`text-[10px] ${(ongoing && CLASS_COLORS[r.classification]) || "bg-gray-400 text-black"}`}
        >
          {r.classification || "Class not listed"}
        </Badge>
      </div>
      <p className="text-xs text-foreground line-clamp-3">
        {r.productDescription}
      </p>
      <p className="text-xs text-muted-foreground">
        <strong>Reason:</strong> {r.reason}
      </p>
      {CLASS_WORDS[r.classification] && (
        <p className="text-[11px] text-muted-foreground">
          {r.classification}: {CLASS_WORDS[r.classification]}.
        </p>
      )}
      {r.distribution && (
        <p className="text-[11px] text-muted-foreground line-clamp-2">
          Distribution, as filed: {r.distribution}
        </p>
      )}
      <p className="text-[11px] text-muted-foreground">{firm}</p>
      <div className="flex flex-wrap items-center justify-between gap-x-3 text-[11px] text-muted-foreground">
        <span>
          Recall initiated {formatDate(r.initiationDate)}. FDA report{" "}
          {formatDate(r.reportDate)}.
        </span>
        {r.recallNumber && (
          <a
            href={`https://api.fda.gov/${type}/enforcement.json?search=recall_number:%22${encodeURIComponent(r.recallNumber)}%22`}
            target="_blank"
            rel="noopener noreferrer"
            className="text-primary underline flex items-center gap-0.5"
          >
            openFDA record {r.recallNumber}
            <ExternalLink aria-hidden="true" className="h-2.5 w-2.5" />
          </a>
        )}
      </div>
    </li>
  );
}
