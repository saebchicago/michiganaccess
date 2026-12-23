import { ProvenanceTag } from "@/components/shared/ProvenanceTag";

/**
 * Michigan's federal "hold harmless" option for Healthy Michigan Plan work
 * requirements. Source: MDHHS work requirements page (updated Dec 9, 2026) and
 * news release (Dec 15, 2026). Update both when the state changes its plan.
 */
export const MDHHS_WORK_RULES_URL =
  "https://www.michigan.gov/healthymiplan/new-medicaid-work-requirements";

/** First day the pause no longer applies, in Michigan local time. */
const PAUSE_OVER_ON = "2027-07-01";

/** The notice changes itself on July 1, 2027, so it never promises an expired protection. */
export function isMedicaidPauseActive(now: Date = new Date()): boolean {
  const michiganDate = new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Detroit",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
  return michiganDate < PAUSE_OVER_ON;
}

function StateLink({ children }: { children: React.ReactNode }) {
  return (
    <a
      href={MDHHS_WORK_RULES_URL}
      target="_blank"
      rel="noopener noreferrer"
      className="underline hover:text-primary"
    >
      {children}
    </a>
  );
}

/** One line for cards. No link, because some cards are links themselves. */
export function MedicaidPauseLine({ now }: { now?: Date }) {
  return (
    <p className="text-xs text-foreground">
      {isMedicaidPauseActive(now)
        ? "Through June 30, 2027, Michigan won't deny or end coverage only over work rules."
        : "Michigan's pause on work-rule coverage losses was set to end June 30, 2027."}
    </p>
  );
}

export function MedicaidPauseNotice({ now }: { now?: Date }) {
  const active = isMedicaidPauseActive(now);
  return (
    <section
      data-testid="medicaid-pause-notice"
      aria-labelledby="medicaid-pause-heading"
      className="rounded-lg border-2 border-primary/40 bg-primary/5 px-6 py-5 space-y-3"
    >
      <div className="flex flex-wrap items-center gap-2">
        <h2 id="medicaid-pause-heading" className="text-xl font-semibold">
          {active
            ? "No one loses coverage only over work rules through June 30, 2027"
            : "Work rules can now affect coverage"}
        </h2>
        <ProvenanceTag label="VERIFIED" source="MDHHS" vintage="December 2026" />
      </div>
      {active ? (
        <>
          <p className="text-sm leading-relaxed">
            Work rules for the Healthy Michigan Plan start January 1, 2027.
            Michigan chose a federal "hold harmless" option, so missing them
            can't be the only reason coverage is denied or ended before July 1,
            2027.
          </p>
          <p className="text-sm leading-relaxed">
            <strong>Still answer every letter and finish every renewal.</strong>{" "}
            The pause doesn't cover other rules. Six-month eligibility periods
            also start January 1.
          </p>
        </>
      ) : (
        <p className="text-sm leading-relaxed">
          Michigan's pause was set to end June 30, 2027. Members may now need to
          show they meet the work rules or are exempt. Check the state's page
          for current rules.
        </p>
      )}
      <p className="text-sm">
        <StateLink>Rules, exemptions and dates from the state</StateLink>
      </p>
    </section>
  );
}
