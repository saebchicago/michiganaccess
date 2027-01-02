import { IntegrityBadge } from "@/components/chna/IntegrityBadge";
import {
  DISPLAY_RANGE_HIGH,
  DISPLAY_RANGE_LOW,
  DUAL_ELIGIBLE_ACS_VINTAGE,
  KFF_MICHIGAN_DUAL_TOTAL_2025,
} from "@/data/dualEligibleExposureFallback";

const n = (v: number) => v.toLocaleString("en-US");

export const DUAL_ALLOCATION_METHOD =
  "Why modeled: these county figures are not enrollment records. AccessMI " +
  "splits a statewide enrollment range by each county's share of a Census " +
  "survey estimate (ACS B27010: people 35 and older reporting both Medicare " +
  `and Medicaid or other means-tested coverage, ${DUAL_ELIGIBLE_ACS_VINTAGE}). ` +
  `Low is the share times ${n(DISPLAY_RANGE_LOW)} (KFF January 2025 figure, ` +
  `${n(KFF_MICHIGAN_DUAL_TOTAL_2025)}, rounded). High is the share times ` +
  `${n(DISPLAY_RANGE_HIGH)} (MACPAC Data Book, calendar year 2022).`;

/** MODELED chip for the county allocation, with the reason and the method. */
export function DualAllocationBadge() {
  return (
    <IntegrityBadge
      label="MODELED"
      source="ACS B27010 survey shares applied to KFF and MACPAC statewide figures"
      vintage={`ACS ${DUAL_ELIGIBLE_ACS_VINTAGE}`}
      method={DUAL_ALLOCATION_METHOD}
      methodHref="/methodology/dual-eligible-exposure"
      hoverOpen
    />
  );
}
