// Census helpers shared by census-acs-proxy, chna-data-proxy and
// dual-eligible-exposure. Duplicates of the logic in the original Supabase
// functions, which in turn mirror src/lib/censusValue.ts in the app
// (functions deploy separately, so keep the mappings in step by hand).
//
// CENSUS_API_KEY is required by every caller. It goes only into the
// upstream URL and is never logged or returned.

export const CENSUS_HOSTS = ["api.census.gov"];

export const ESTIMATE_SENTINEL_REASONS = {
  [-666666666]: "Suppressed by Census: the estimate could not be computed or published under ACS rules",
  [-999999999]: "Census withheld this value because the geographic sample was too small",
  [-888888888]: "Not applicable or unavailable for this geography",
};
export const MOE_SENTINEL_REASONS = {
  [-222222222]: "Margin of error not computed: too few sample observations",
  [-333333333]: "Margin of error not computed: median falls in an open-ended interval",
};

/** Census answers an invalid or expired key with HTTP 200 and an HTML page. */
export function isInvalidKeyBody(text) {
  return /invalid key/i.test(text);
}

export const INVALID_KEY_HINT =
  "The Census API rejected the configured key ('Invalid Key'). Request a new key at https://api.census.gov/data/key_signup.html, activate it via the confirmation email, and update the CENSUS_API_KEY environment variable in Netlify.";
