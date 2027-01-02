import { IntegrityBadge } from "@/components/chna/IntegrityBadge";
import {
  DISPLAY_RANGE_HIGH,
  DISPLAY_RANGE_LOW,
  DUAL_ELIGIBLE_ACS_VINTAGE,
} from "@/data/dualEligibleExposureFallback";

const n = (v: number) => v.toLocaleString("en-US");

export const DUAL_ALLOCATION_METHOD =
  "Why modeled: not an enrollment record. A statewide range " +
  `(${n(DISPLAY_RANGE_LOW)} to ${n(DISPLAY_RANGE_HIGH)}, as recorded from KFF 2025 and MACPAC 2022) ` +
  "is split by each county's share of Census survey responses " +
  `(ages 35+, ACS ${DUAL_ELIGIBLE_ACS_VINTAGE}). ` +
  "Some county figures differ from 2025 CMS enrollment counts by tens of percent.";

/** MODELED chip for the county allocation, with the reason and the method. */
export function DualAllocationBadge({ inline = false }: { inline?: boolean }) {
  return (
    <IntegrityBadge
      label="MODELED"
      source="ACS B27010 survey shares applied to KFF and MACPAC statewide figures"
      vintage={`ACS ${DUAL_ELIGIBLE_ACS_VINTAGE}`}
      method={DUAL_ALLOCATION_METHOD}
      methodHref="/methodology/dual-eligible-exposure"
      hoverOpen
      inline={inline}
      compact
    />
  );
}
