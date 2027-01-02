import type { IntegrityLabel } from "@/types/chna";
import { ProvenanceTag } from "@/components/shared/ProvenanceTag";

interface IntegrityBadgeProps {
  label: IntegrityLabel;
  /** Source organization (e.g. "CDC PLACES"). Shown in the popover. */
  source?: string;
  /** Data vintage (e.g. "2022 5-Year ACS"). Shown in the popover. */
  vintage?: string;
  /** Why the figure is labeled this way. */
  method?: string;
  /** Link to the fuller explanation. */
  methodHref?: string;
  className?: string;
  /** Legend entry - explains the label, asserts nothing. See ProvenanceTag. */
  legend?: boolean;
  /** Also open on hover and keyboard focus. See ProvenanceTag. */
  hoverOpen?: boolean;
  /** With hoverOpen: show the note in the page below the chip. */
  inline?: boolean;
  /** Short note without the label explainer and source paragraph. */
  compact?: boolean;
}

/**
 * Thin wrapper around the platform-wide ProvenanceTag (shared/ProvenanceTag.tsx)
 * kept at this path/export name so existing call sites and vi.mock() targets
 * across the CHNA surfaces don't need to change. VERIFIED / MODELED /
 * PROJECTED / PENDING must read identically everywhere on the platform -
 * ProvenanceTag is now the single implementation both names render.
 */
export function IntegrityBadge({
  label,
  source,
  vintage,
  method,
  methodHref,
  className,
  legend,
  hoverOpen,
  inline,
  compact,
}: IntegrityBadgeProps) {
  return (
    <ProvenanceTag
      label={label}
      source={source}
      vintage={vintage}
      method={method}
      methodHref={methodHref}
      className={className}
      legend={legend}
      hoverOpen={hoverOpen}
      inline={inline}
      compact={compact}
    />
  );
}
