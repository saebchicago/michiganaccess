/**
 * CDC PLACES release labels for the ZIP pages, read from the data rather than
 * typed into each page. scripts/refresh-cdc-places-county.mjs records the
 * release names from data.cdc.gov.
 */
import { baselines } from "@/data/cdc-places-county.generated.json";

const years = Object.values(baselines.measures).map((m) => m.year).sort();
const oldest = years[0];
const newest = years[years.length - 1];

/** Release of the ZCTA dataset the ZIP values are fetched from. */
export const PLACES_ZIP_LABEL = `CDC PLACES ${baselines.zcta_release} release`;
/** Release of the county dataset the Michigan figures are computed from. */
export const PLACES_COUNTY_LABEL = `CDC PLACES ${baselines.county_release} release`;
/** Survey years behind the estimates. */
export const PLACES_SURVEY_LABEL =
  oldest === newest ? `BRFSS ${newest}` : `BRFSS ${newest}; some measures ${oldest}`;
export const PLACES_ZIP_VINTAGE = `${PLACES_ZIP_LABEL} (${PLACES_SURVEY_LABEL})`;
export const PLACES_COUNTY_VINTAGE = `${PLACES_COUNTY_LABEL} (${PLACES_SURVEY_LABEL})`;
