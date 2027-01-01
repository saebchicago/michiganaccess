import { IntegrityBadge } from "@/components/chna/IntegrityBadge";
import { baselines } from "@/data/cdc-places-county.generated.json";
import {
  BRFSS_CHECK_TEXT,
  BRFSS_CHECK_YEAR,
  METHODOLOGY_PLACES_HREF,
  MI_BASELINE_METHOD,
} from "@/config/modeledMethods";
import { PLACES_COUNTY_LABEL, PLACES_COUNTY_VINTAGE } from "@/config/placesRelease";

/** Method note shown wherever a ZIP estimate sits beside the Michigan figure. */
export function PlacesBaselineNote({ className = "" }: { className?: string }) {
  return (
    <div className={`space-y-1 text-[10px] text-muted-foreground ${className}`}>
      <p>
        Michigan (modeled) figures for CDC PLACES measures are AccessMI
        calculations: the average of {PLACES_COUNTY_LABEL} county estimates
        (crude prevalence) for all 83 counties, weighted by adults 18+. CDC does
        not publish them as state figures and no confidence interval is
        available. Small differences may not be meaningful. A figure is left out
        when it cannot be computed this way or the ZIP estimate is from a
        different survey year.{" "}
        <IntegrityBadge
          label="MODELED"
          source="AccessMI population-weighted aggregate of CDC PLACES county estimates (swc5-untb)"
          vintage={PLACES_COUNTY_VINTAGE}
          method={MI_BASELINE_METHOD}
          methodHref={METHODOLOGY_PLACES_HREF}
        />
      </p>
      <p>
        Cross-check, CDC&#39;s direct BRFSS {BRFSS_CHECK_YEAR} survey of
        Michigan: {BRFSS_CHECK_TEXT}.{" "}
        <a
          href={baselines.brfss_source_url}
          target="_blank"
          rel="noopener noreferrer"
          className="underline"
        >
          BRFSS prevalence data
        </a>{" "}
        <IntegrityBadge
          label="VERIFIED"
          source="CDC BRFSS Prevalence Data"
          vintage={`BRFSS ${BRFSS_CHECK_YEAR}`}
        />
      </p>
    </div>
  );
}
