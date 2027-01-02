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
   */
  hoverOpen?: boolean;
  /**
   * With hoverOpen: show the note in the page flow below the chip instead of
   * floating over it, so it covers no figure and is never cut off.
   */
  inline?: boolean;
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
  method,
  methodHref,
  className,
  legend = false,
  hoverOpen = false,
  inline = false,
}: ProvenanceTagProps) {
  const { classes, Icon, description } = STYLES[label];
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

  // The inline note has no popover layer to dismiss it, and it may open below
  // the fold: close on an outside press, and bring it into view.
  useEffect(() => {
    if (!inline || !open) return;
    if (!contentRef.current?.matches(":hover") && !triggerRef.current?.matches(":hover")) {
      contentRef.current?.scrollIntoView?.({ block: "nearest" });
    }
    const dismiss = (e: PointerEvent) => {
      const target = e.target as Node;
      if (triggerRef.current?.contains(target) || contentRef.current?.contains(target)) return;
      setOpen(false);
    };
    document.addEventListener("pointerdown", dismiss);
    return () => document.removeEventListener("pointerdown", dismiss);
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
    if (e.pointerType === "mouse") show();
  };

  const hoverTriggerProps = hoverOpen
    ? {
        onPointerEnter: showOnHover,
        onPointerLeave: hideSoon,
        onPointerDown: (e: React.PointerEvent) => {
          press.current = { type: e.pointerType, wasOpen: open };
        },
        onFocus: () => {
          if (!restoringFocus.current) show();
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
      <p className="text-muted-foreground leading-relaxed">{explainer}</p>
      {method && (
        <p className="mt-2 font-normal text-foreground leading-relaxed">{method}</p>
      )}
      {provenance && (
        <p className="mt-2 text-foreground/80 leading-relaxed">
          <span className="font-semibold">Source:</span> {provenance}
        </p>
      )}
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
    </>
  );

  if (inline) {
    const leaving = (e: React.FocusEvent) => {
      const next = e.relatedTarget as Node | null;
      if (next && !triggerRef.current?.contains(next) && !contentRef.current?.contains(next)) {
        setOpen(false);
      }
    };
    return (
      <div
        onBlur={leaving}
        onKeyDown={(e) => {
          if (e.key !== "Escape" || !open) return;
          restoringFocus.current = true;
          triggerRef.current?.focus();
          restoringFocus.current = false;
          setOpen(false);
        }}
      >
        {React.cloneElement(chip, { "aria-expanded": open, "aria-controls": noteId })}
        {open && (
          <div
            id={noteId}
            ref={contentRef}
            role="group"
            aria-label={`${label} explanation`}
            onPointerEnter={showOnHover}
            onPointerLeave={hideSoon}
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
        className="max-h-[var(--radix-popover-content-available-height)] w-72 overflow-y-auto text-left text-xs normal-case tracking-normal"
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
