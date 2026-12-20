/**
 * Search titles and descriptions for the place pages that Search Console
 * shows ranking: /county/<slug>/help and /region/<id>.
 *
 * scripts/prerender-meta.mjs mirrors both functions (countyHelpSeo and
 * regionRouteMeta) for the raw HTML a crawler reads before hydration; keep
 * the two in step so the head does not change when the app mounts.
 *
 * Rule: a title only promises what the page renders. The county help title
 * names hospitals or health centers only when the verified CMS + HRSA extract
 * holds one in that county, and it never names a health department, because
 * the repo holds no verified record of one. The title never names an MDHHS
 * office either; the description names one only when the MDHHS county office
 * directory (src/data/mdhhs-county-offices.generated.json) lists one.
 */
import type { VerifiedHealthFacility } from "@/data/verifiedHealthFacilities";
import type { MichiganRegion } from "@/data/michigan-regions";

export interface PlaceSeo {
  title: string;
  description: string;
}

function plural(n: number, one: string, many: string): string {
  return `${n} ${n === 1 ? one : many}`;
}

export function countyHelpSeo(
  county: string,
  sites: Pick<VerifiedHealthFacility, "type">[],
  officeCount = 0,
): PlaceSeo {
  const hospitals = sites.filter((f) => f.type === "hospital").length;
  const centers = sites.filter((f) => f.type === "fqhc").length;
  const kinds: string[] = [];
  if (hospitals > 0) kinds.push("hospitals");
  if (centers > 0) kinds.push("health centers");
  const counts: string[] = [];
  if (hospitals > 0) counts.push(plural(hospitals, "hospital", "hospitals"));
  if (centers > 0)
    counts.push(plural(centers, "health center site", "health center sites"));
  return {
    title: kinds.length
      ? `${county} County, MI local help: ${kinds.join(", ")} and benefits | Access Michigan`
      : `${county} County, MI local help: benefits and assistance programs | Access Michigan`,
    description:
      officeCount > 0
        ? counts.length
          ? `${county} County, Michigan local help: MDHHS office address and phone, ${counts.join(" and ")} with addresses and phone numbers (CMS, HRSA), ` +
            "and assistance programs. Call 2-1-1 anytime."
          : `${county} County, Michigan local help: MDHHS office address and phone, ` +
            "assistance programs matched to measured local needs, and nearby care options. Call 2-1-1 anytime."
        : counts.length
          ? `${county} County, Michigan local help: ${counts.join(" and ")} with addresses and phone numbers (CMS, HRSA), ` +
            "assistance programs, and how to reach MDHHS benefits. Call 2-1-1 anytime."
          : `${county} County, Michigan local help: assistance programs matched to measured local needs, ` +
            "nearby care options, and how to reach MDHHS benefits. Call 2-1-1 anytime.",
  };
}

/** "Southeast Michigan" stays as is; "Upper Peninsula" gains "of Michigan". */
export function regionLabel(name: string): string {
  return /michigan/i.test(name)
    ? `${name} region`
    : `${name} region of Michigan`;
}

export function regionSeo(
  region: Pick<MichiganRegion, "name" | "counties">,
): PlaceSeo {
  const n = region.counties.length;
  const lead = region.counties.slice(0, 5).join(", ");
  const label = regionLabel(region.name);
  return {
    title: `${label}: ${n} counties, health data and local help | Access Michigan`,
    description:
      `${label}: ${n} counties including ${lead}. Health benchmarks against state and national averages, ` +
      "hospitals and community resources, and a local help page for every county.",
  };
}
