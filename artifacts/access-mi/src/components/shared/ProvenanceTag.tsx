import * as React from "react";
import { useEffect, useId, useRef, useState } from "react";
import {
  CheckCircle2,
  Calculator,
  TrendingUp,
  Clock,
  ArrowRight,
} from "lucide-react";
import { Link } from "react-router-dom";
import { cn } from "@/lib/utils";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import type { ProvenanceLabel } from "@/types/provenance";
import {
  GENERAL_MODELED_METHOD,
  MODELED_FIGURES_HREF,
} from "@/config/modeledMethods";

export type { ProvenanceLabel };

interface ProvenanceTagProps {
  label: ProvenanceLabel;
  source?: string;
  vintage?: string;
  /** Short plain-language note: what the figure is and why it carries this label. */
  method?: string;
  /** In-app link to the fuller explanation, shown as "How this is calculated". */
  methodHref?: string;
  className?: string;
  /**
   * Render as a LEGEND entry - the chip explains what the label means and
   * asserts nothing about any particular figure. Without this, a VERIFIED
   * chip with no `source` is a claim ("confirmed from a primary source")
   * that names no source; check-page-provenance fails the build on those.
   */
  legend?: boolean;
  /**
   * Also open on mouse hover and keyboard focus, not only on click or tap.
   * Enter or Space then moves focus into the note so its links are reachable.
   * On by default for MODELED, which also gets a general reason and a method
   * link when the caller gives none.
   */
  hoverOpen?: boolean;
  /**
   * With hoverOpen: show the note in the page flow below the chip instead of
   * floating over it, so it covers no figure and is never cut off.
   */
  inline?: boolean;
  /**
   * Keep the note short enough to show whole: leaves out the generic label
   * explainer and the source paragraph. Use only when `method` names the sources.
   */
  compact?: boolean;
}

const STYLES: Record<
  ProvenanceLabel,
  { classes: string; Icon: typeof CheckCircle2; description: string }
> = {
  VERIFIED: {
    classes:
      "border-michigan-forest/30 bg-michigan-forest/10 text-michigan-forest-deep",
    Icon: CheckCircle2,
    description: "Confirmed from a primary federal or state source.",
  },
  MODELED: {
    classes:
      "border-michigan-teal/30 bg-michigan-teal/10 text-michigan-teal-deep",
    Icon: Calculator,
    description: "Derived or calculated from verified inputs.",
  },
  PROJECTED: {
    classes:
      "border-michigan-gold/30 bg-michigan-gold/10 text-michigan-gold-deep",
    Icon: TrendingUp,
    description: "Forward-looking estimate.",
  },
  PENDING: {
    classes:
      "border-michigan-slate/30 bg-michigan-slate/10 text-muted-foreground",
    Icon: Clock,
    description: "This metric has not been ingested yet.",
  },
};

/**
 * Provenance chip rendered next to a metric. Clicking, focusing, or tapping
 * the chip opens a popover with the source + vintage and a one-click link
 * to the full source ledger. The popover is keyboard-accessible by virtue of
 * the underlying Radix Popover primitive (Enter / Space open it, Escape
 * closes it, Tab moves focus into the content).
 *
 * The native `title` attribute is kept on the trigger as a fallback for
 * hover users and assistive technology that reads it before the popover
 * opens.
 */
export function ProvenanceTag({
  label,
  source,
  vintage,
  method: methodProp,
  methodHref: methodHrefProp,
  className,
  legend = false,
  hoverOpen: hoverOpenProp,
  inline = false,
  compact = false,
}: ProvenanceTagProps) {
  const { classes, Icon, description } = STYLES[label];
  const modeled = label === "MODELED" && !legend;
  const hoverOpen = hoverOpenProp ?? label === "MODELED";
  const method = methodProp ?? (modeled ? GENERAL_MODELED_METHOD : undefined);
  const methodHref = methodHrefProp ?? (modeled ? MODELED_FIGURES_HREF : undefined);
  const provenance = [source, vintage].filter(Boolean).join(" - ");
  const explainer = legend
    ? `Label meaning: ${description.replace(/^This metric/, "The metric")}`
    : description;
  const title = provenance
    ? `${explainer} ${provenance}. Click to open source.`
    : `${explainer} Click for source ledger.`;

  const [open, setOpen] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const closeTimer = useRef<number | undefined>(undefined);
  const press = useRef({ type: "", wasOpen: false });
  const restoringFocus = useRef(false);
  const noteId = useId();
  const openedByHover = useRef(false);

  // The inline note has no popover layer to dismiss it, and it may open below
  // the fold. It closes on Escape from anywhere, and after a click elsewhere.
  // Never on press, blur or pointer leave: closing moves the page below it, and
  // the press would land on nothing.
  useEffect(() => {
    if (!inline || !open) return;
    const holds = (node: Node | null) =>
      !!node && (triggerRef.current?.contains(node) || contentRef.current?.contains(node));
    const scroll = window.setTimeout(() => {
      if (!openedByHover.current) contentRef.current?.scrollIntoView?.({ block: "nearest" });
    }, 0);
    const onClick = (e: MouseEvent) => {
      if (!holds(e.target as Node)) setOpen(false);
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      if (holds(document.activeElement)) {
        restoringFocus.current = true;
        triggerRef.current?.focus();
        restoringFocus.current = false;
      }
      setOpen(false);
    };
    document.addEventListener("click", onClick);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      window.clearTimeout(scroll);
      document.removeEventListener("click", onClick);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [inline, open]);

  const show = () => {
    window.clearTimeout(closeTimer.current);
    setOpen(true);
  };
  // A short delay lets the pointer travel from the chip into the note.
  const hideSoon = (e: React.PointerEvent) => {
    if (e.pointerType !== "mouse") return;
    window.clearTimeout(closeTimer.current);
    closeTimer.current = window.setTimeout(() => {
      const active = document.activeElement;
      if (active === triggerRef.current || contentRef.current?.contains(active)) return;
      setOpen(false);
    }, 150);
  };
  const showOnHover = (e: React.PointerEvent) => {
    if (e.pointerType !== "mouse") return;
    if (!open) openedByHover.current = true;
    show();
  };

  const hoverTriggerProps = hoverOpen
    ? {
        onPointerEnter: showOnHover,
        onPointerLeave: inline ? undefined : hideSoon,
        onPointerDown: (e: React.PointerEvent) => {
          press.current = { type: e.pointerType, wasOpen: open };
        },
        onFocus: () => {
          if (restoringFocus.current) return;
          openedByHover.current = false;
          show();
        },
        onClick: (e: React.MouseEvent) => {
          e.preventDefault(); // replaces the default open/close toggle
          const fromKeyboard = e.detail === 0;
          const secondTap =
            !fromKeyboard && press.current.type === "touch" && press.current.wasOpen;
          if (secondTap) {
            setOpen(false);
            return;
          }
          openedByHover.current = false;
          show();
          if (fromKeyboard) {
            window.setTimeout(() => contentRef.current?.querySelector("a")?.focus(), 0);
          }
        },
      }
    : {};

  const hoverContentProps = hoverOpen
    ? {
        onPointerEnter: showOnHover,
        onPointerLeave: hideSoon,
        onOpenAutoFocus: (e: Event) => e.preventDefault(),
        onCloseAutoFocus: (e: Event) => e.preventDefault(),
        onEscapeKeyDown: () => {
          if (!contentRef.current?.contains(document.activeElement)) return;
          restoringFocus.current = true;
          triggerRef.current?.focus();
          restoringFocus.current = false;
        },
      }
    : {};

  const chip = (
    <button
      type="button"
      ref={triggerRef}
      {...hoverTriggerProps}
      className={cn(
        "inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider transition-shadow focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1",
        classes,
        className,
      )}
      title={hoverOpen ? undefined : title}
      aria-label={`Provenance: ${label}${source ? `. Source: ${source}` : ""}. ${method ? "Click for how this is calculated." : "Click for source ledger."}`}
    >
      <Icon className="h-2.5 w-2.5" aria-hidden="true" />
      {label}
    </button>
  );

  const note = (
    <>
      <p className="font-semibold text-foreground text-[11px] uppercase tracking-wider mb-1.5">
        {label}
      </p>
      {!compact && <p className="text-muted-foreground leading-relaxed">{explainer}</p>}
      {method && (
        <p className="mt-2 font-normal text-foreground leading-relaxed">{method}</p>
      )}
      {provenance && !compact && (
        <p className="mt-2 text-foreground/80 leading-relaxed">
          <span className="font-semibold">Source:</span> {provenance}
        </p>
      )}
      <div className={compact ? "flex flex-wrap gap-x-4" : "contents"}>
      {methodHref && (
        <Link
          to={methodHref}
          className="mt-3 flex items-center gap-1 text-primary hover:underline text-[11px] font-medium"
        >
          How this is calculated
          <ArrowRight className="h-3 w-3" aria-hidden="true" />
        </Link>
      )}
      <Link
        to="/data-sources"
        className="mt-3 inline-flex items-center gap-1 text-primary hover:underline text-[11px] font-medium"
      >
        View source ledger
        <ArrowRight className="h-3 w-3" aria-hidden="true" />
      </Link>
      </div>
    </>
  );

  if (inline) {
    return (
      <div>
        {React.cloneElement(chip, { "aria-expanded": open, "aria-controls": noteId })}
        {open && (
          <div
            id={noteId}
            ref={contentRef}
            role="group"
            aria-label={`${label} explanation`}
            className="mt-2 scroll-mb-40 scroll-mt-36 rounded-md border bg-popover p-3 text-left text-xs normal-case tracking-normal text-popover-foreground shadow-md"
          >
            {note}
          </div>
        )}
      </div>
    );
  }

  return (
    <Popover {...(hoverOpen ? { open, onOpenChange: setOpen } : {})}>
      <PopoverTrigger asChild>{chip}</PopoverTrigger>
      <PopoverContent
        ref={contentRef}
        {...hoverContentProps}
        className={cn(
          "max-h-[var(--radix-popover-content-available-height)] overflow-y-auto text-left text-xs normal-case tracking-normal",
          compact ? "w-80 p-3" : "w-72",
        )}
        align="start"
        // Keep clear of the sticky header and the fixed bottom bars on phones.
        collisionPadding={{ top: 130, bottom: 140, left: 8, right: 8 }}
        aria-label={`${label} explanation`}
      >
        {note}
      </PopoverContent>
    </Popover>
  );
}
