import { ProvenanceTag } from "@/components/shared/ProvenanceTag";
import {
  IRS_RATIO_METHOD,
  IRS_SMALL_BASE,
  IRS_SMALL_BASE_NOTE,
  METHODOLOGY_IRS_HREF,
} from "@/config/modeledMethods";
import { IRS_SOI_URL, IRS_SOI_VINTAGE } from "@/data/irs-zip-income";

/** MODELED label for a figure AccessMI computes from the IRS ZIP file. */
export function IrsLabel({ method = IRS_RATIO_METHOD }: { method?: string }) {
  return (
    <ProvenanceTag
      label="MODELED"
      source={`IRS SOI ZIP Code Data, ${IRS_SOI_VINTAGE}, ${IRS_SOI_URL}`}
      vintage={IRS_SOI_VINTAGE}
      method={method}
      methodHref={METHODOLOGY_IRS_HREF}
    />
  );
}

/**
 * The number of returns an IRS average rests on, with a caution when small.
 * `compact` is for narrow table cells: the caller prints the caution below.
 */
export function IrsBase({
  count,
  kind = "returns",
  compact = false,
}: {
  count: number;
  kind?: string;
  compact?: boolean;
}) {
  const small = count < IRS_SMALL_BASE;
  return (
    <span className="block font-sans text-[10px] font-normal leading-snug text-muted-foreground">
      {compact ? `${count.toLocaleString()} ${kind}` : `Mean of ${count.toLocaleString()} ${kind}.`}
      {compact && small && <span className="block text-foreground">Small base</span>}
      {!compact && small && (
        <span className="block text-foreground">{IRS_SMALL_BASE_NOTE}</span>
      )}
    </span>
  );
}
