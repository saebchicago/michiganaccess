// Shared by the food and drug recall cards, which read openFDA enforcement reports.
// Status and class wording follows FDA's "Enforcement Report Information and
// Definitions" page.
import { useState } from "react";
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

const STATUS_TERMS = ["Ongoing", "Completed", "Terminated", "Pending"];

const request = (url: string) =>
  fetch(url, { signal: AbortSignal.timeout(10_000) });

// openFDA answers a search with no matches with 404 NOT_FOUND, and answers a
// query for a field that does not exist the same way. A 404 means "none" only
// if the same endpoint and fields still answer: each check counts statuses for
// one part of the query and must show ended recalls, no ongoing ones, and no
// status this code does not know.
async function confirmNone(checks: string[]) {
  for (const url of checks) {
    const res = await request(url);
    if (!res.ok) throw new Error(`openFDA check failed: ${res.status}`);
    const terms: { term: string; count: number }[] =
      (await res.json())?.results ?? [];
    const ended = terms.some((t) => t.term === "Terminated" && t.count > 0);
    const consistent = terms.every(
      (t) => STATUS_TERMS.includes(t.term) && t.term !== "Ongoing",
    );
    if (!ended || !consistent) throw new Error("openFDA empty result unproven");
  }
}

export async function fetchRecalls(
  url: string,
  emptyChecks: string[],
): Promise<RecallList> {
  // Failures throw: an empty list must only ever mean openFDA has none.
  const res = await request(url);
  if (res.status === 404) {
    const body = await res.json();
    if (body?.error?.code !== "NOT_FOUND")
      throw new Error("openFDA request failed: 404");
    await confirmNone(emptyChecks);
    return { total: 0, recalls: [] };
  }
  if (!res.ok) throw new Error(`openFDA request failed: ${res.status}`);
  const data = await res.json();
  if (!Array.isArray(data?.results) || data.results.length === 0)
    throw new Error("openFDA response had no recall list");
  const seen = new Set<string>();
  const results = data.results.filter((r: any) => {
    if (!r.recall_number) return true;
    if (seen.has(r.recall_number)) return false;
    seen.add(r.recall_number);
    return true;
  });
  return {
    total: data.meta?.results?.total,
    recalls: results.map((r: any) => ({
      recallNumber: r.recall_number || "",
      status: r.status || "",
      classification: r.classification || "",
      productDescription: r.product_description || "",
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

/** Filed text that is cut by length, with a control that shows all of it. */
function LongText({
  label,
  name,
  text,
  className,
}: {
  label?: string;
  name: string;
  text: string;
  className: string;
}) {
  const [open, setOpen] = useState(false);
  const long = text.length > LONG;
  return (
    <p className={className}>
      {label}
      {long && !open ? `${text.slice(0, LONG).trimEnd()}... ` : `${text} `}
      {long && (
        <button
          type="button"
          aria-expanded={open}
          onClick={() => setOpen(!open)}
          className="text-primary underline py-1"
        >
          {open ? "Show less" : "Show more"}
          <span className="sr-only"> of the {name}</span>
        </button>
      )}
    </p>
  );
}

const LONG = 160;

export function RecallRow({
  recall: r,
  type,
  reasons,
}: {
  recall: Recall;
  type: "food" | "drug";
  /** Why the record is in a filtered list. */
  reasons?: string[];
}) {
  // Only a recall still in progress gets the warning treatment.
  const ongoing = r.status === "Ongoing";
  const firm = [r.recallingFirm, r.city, r.state].filter(Boolean).join(", ");
  return (
    <li
      tabIndex={-1}
      className="rounded-lg border border-border p-3 space-y-1.5 break-words"
    >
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
      {reasons && reasons.length > 0 && (
        <p className="flex flex-wrap gap-1">
          <span className="sr-only">Listed because: </span>
          {reasons.map((reason) => (
            <Badge key={reason} variant="outline" className="text-[10px]">
              {reason}
            </Badge>
          ))}
        </p>
      )}
      <LongText
        name="product description"
        text={r.productDescription}
        className="text-xs text-foreground"
      />
      <p className="text-xs text-muted-foreground">
        <strong>Reason:</strong> {r.reason}
      </p>
      {CLASS_WORDS[r.classification] && (
        <p className="text-[11px] text-muted-foreground">
          {r.classification}: {CLASS_WORDS[r.classification]}.
        </p>
      )}
      {r.distribution && (
        <LongText
          label="Distribution, as filed: "
          name="distribution list"
          text={r.distribution}
          className="text-[11px] text-muted-foreground"
        />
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
            openFDA record {r.recallNumber} (JSON)
            <ExternalLink aria-hidden="true" className="h-2.5 w-2.5" />
          </a>
        )}
      </div>
    </li>
  );
}
