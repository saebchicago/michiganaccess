/**
 * /county/<slug>/help - the full version of the county brief's resource
 * bridge. Every shortage measured in the county, every matching program, no
 * truncation, plus the inputs that could not be assessed so a reader is never
 * left thinking an unmeasured need was measured and found absent.
 */
import { Link, useParams } from "react-router-dom";
import { LifeBuoy, ArrowLeft, Phone, Hospital, Landmark } from "lucide-react";
import Layout from "@/components/layout/Layout";
import Breadcrumbs from "@/components/layout/Breadcrumbs";
import NotFound from "./NotFound";
import { Card, CardContent } from "@/components/ui/card";
import { usePageMeta } from "@/hooks/usePageMeta";
import { slugToCounty, countyToSlug } from "@/utils/countyUtils";
import { detectShortages } from "@/lib/countyShortages";
import ShortageBlock, { ExtLink } from "@/components/brief/ShortageBlock";
import {
  facilitiesInCounty,
  VERIFIED_FACILITY_SOURCE_LABEL,
} from "@/data/verifiedHealthFacilities";
import { IntegrityBadge } from "@/components/chna/IntegrityBadge";
import {
  mdhhsOfficesForCounty,
  MDHHS_OFFICES_READ_ON,
  MDHHS_OFFICES_SOURCE_LABEL,
} from "@/data/mdhhsCountyOffices";
import { countyHelpSeo } from "@/utils/placeSeo";

export default function CountyHelpPage() {
  const { slug } = useParams<{ slug: string }>();
  const county = slug ? slugToCounty(slug) : null;

  // Verified care sites in this county (CMS + HRSA extract). Listed on every
  // county's page, not only under a primary care shortage, because finding a
  // local hospital or health center is what most visitors arrive for.
  const sites = county ? facilitiesInCounty(county) : [];
  const offices = county ? mdhhsOfficesForCounty(county) : [];
  const seo = county ? countyHelpSeo(county, sites, offices) : null;

  usePageMeta({
    title: seo ? seo.title : "Get help in your county | Access Michigan",
    description: seo
      ? seo.description
      : "Programs serving Michigan counties, matched to measured local shortages.",
    path: county ? `/county/${countyToSlug(county)}/help` : undefined,
  });

  if (!county) return <NotFound />;

  const { shortages, unassessed } = detectShortages(county);

  return (
    <Layout>
      <section className="bg-gradient-to-b from-primary/5 to-background py-10 lg:py-14">
        <div className="container max-w-3xl">
          <Breadcrumbs
            items={[
              { label: `${county} County`, href: `/county/${countyToSlug(county)}` },
              { label: "Get help" },
            ]}
          />
          <h1 className="mt-3 text-2xl font-bold text-foreground lg:text-4xl">
            Get help in {county} County
          </h1>
          <p className="mt-2 text-muted-foreground">
            Find care in {county} County or look up assistance programs.
            Check each program’s service area before applying.
          </p>
          <nav aria-label="Find local help" className="mt-2 flex flex-wrap gap-x-5 text-sm font-semibold text-primary">
            {offices.length > 0 && (
              <a className="py-3 underline underline-offset-4" href="#benefits-office">
                MDHHS address and phone
              </a>
            )}
            {sites.length > 0 && (
              <a className="py-3 underline underline-offset-4" href="#care-sites">
                Local care sites
              </a>
            )}
            <Link className="py-3 underline underline-offset-4" to="/community-resources">
              Browse assistance programs
            </Link>
          </nav>
          <p className="mt-3 text-sm">
            <a
              href="tel:211"
              className="inline-flex items-center gap-1.5 font-semibold text-primary underline"
            >
              <Phone className="h-4 w-4" /> Call 2-1-1
            </a>
            <span className="text-muted-foreground">
              {" "}
              for a live referral, any time, free.
            </span>
          </p>
        </div>
      </section>

      <section className="container max-w-3xl pb-16 space-y-6">
        <Card className="border-primary/20">
          <CardContent className="py-5 space-y-4">
            <h2 className="text-sm font-bold text-foreground flex items-center gap-1.5">
              <LifeBuoy className="h-4 w-4 text-primary" />
              Measured needs in {county} County
            </h2>

            {shortages.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                No tracked shortage crossed its threshold in this county on the
                published figures. That is not the same as no need: call 2-1-1
                or browse the resource directory for a specific situation.
              </p>
            ) : (
              <div className="space-y-4">
                {shortages.map((s) => (
                  <ShortageBlock key={s.id} county={county} shortage={s} />
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        {unassessed.length > 0 && (
          <Card>
            <CardContent className="py-5 space-y-2">
              <h2 className="text-sm font-bold text-foreground">
                Not yet assessed for {county} County
              </h2>
              <p className="text-xs text-muted-foreground">
                These inputs have no published county value in the current data
                vintages, so no conclusion is drawn either way.
              </p>
              <ul className="list-disc pl-5 text-xs text-muted-foreground space-y-1">
                {unassessed.map((u) => (
                  <li key={u}>{u}</li>
                ))}
              </ul>
            </CardContent>
          </Card>
        )}

        <Card>
          <CardContent className="py-5 space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              <h2 id="care-sites" tabIndex={-1} className="scroll-mt-24 text-sm font-bold text-foreground flex items-center gap-1.5">
                <Hospital className="h-4 w-4 text-primary" />
                Hospitals and health centers in {county} County
              </h2>
              {sites.length > 0 && (
                <IntegrityBadge
                  label="VERIFIED"
                  source={VERIFIED_FACILITY_SOURCE_LABEL}
                />
              )}
            </div>
            {sites.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                No CMS-certified hospital or HRSA health center site is located
                in this county. The nearest sites are in neighboring counties:
                use <Link to="/find-care" className="text-primary underline">Find Care</Link>{" "}
                to sort by distance.
              </p>
            ) : (
              <ul className="space-y-2">
                {sites.map((f) => (
                  <li key={f.id} className="text-sm">
                    <span className="font-medium text-foreground">{f.name}</span>
                    <span className="text-muted-foreground">
                      {" "}
                      ({f.type === "fqhc" ? "health center" : "hospital"})
                    </span>
                    <span className="block text-xs text-muted-foreground">
                      {[f.address, f.city].filter(Boolean).join(", ")}
                      {f.phone && (
                        <>
                          {" - "}
                          <a
                            href={`tel:${f.phone.replace(/[^0-9+]/g, "")}`}
                            className="text-primary underline"
                          >
                            {f.phone}
                          </a>
                        </>
                      )}
                    </span>
                  </li>
                ))}
              </ul>
            )}
            <p className="text-[11px] text-muted-foreground">
              Sites: {VERIFIED_FACILITY_SOURCE_LABEL}. Call ahead to confirm
              hours and services.
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="py-5 space-y-2">
            <h2 id="benefits-office" tabIndex={-1} className="scroll-mt-24 text-sm font-bold text-foreground flex items-center gap-1.5">
              <Landmark className="h-4 w-4 text-primary" />
              MDHHS {offices.length > 1 ? "offices" : "office"} for {county} County
            </h2>
            {offices.length > 0 ? (
              <ul className="space-y-3 text-sm">
                {offices.map((o) => (
                  <li key={o.sourceUrl}>
                    {o.name !== `${county} County` && (
                      <p className="font-medium text-foreground">{o.name}</p>
                    )}
                    <p className="text-foreground">{o.address}</p>
                    <p className="flex flex-wrap items-center gap-x-3">
                      <a
                        href={`tel:${o.phone.replace(/[^\d]/g, "")}`}
                        className="inline-flex items-center gap-1 text-primary underline"
                      >
                        <Phone className="h-3.5 w-3.5" aria-hidden="true" />
                        {o.phone}
                      </a>
                      <ExtLink href={o.sourceUrl}>State directory entry</ExtLink>
                    </p>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-muted-foreground">
                No office listing for {county} County. Call 2-1-1 for the
                office that serves this county.
              </p>
            )}
            <p className="text-[11px] text-muted-foreground">
              From the {MDHHS_OFFICES_SOURCE_LABEL}, read {MDHHS_OFFICES_READ_ON}.
              Access Michigan is an independent civic site, not part of MDHHS.
              Call ahead to confirm hours.
            </p>
            <ul className="list-disc pl-5 text-sm space-y-1">
              <li>
                <ExtLink href="https://newmibridges.michigan.gov">
                  MI Bridges
                </ExtLink>
                <span className="text-muted-foreground">
                  {" "}
                  - apply for or manage Medicaid, food and cash assistance
                </span>
              </li>
              <li>
                <ExtLink href="https://www.michigan.gov/mdhhs">
                  Michigan Department of Health and Human Services
                </ExtLink>
                <span className="text-muted-foreground">
                  {" "}
                  - official state site for county offices and local health
                  departments
                </span>
              </li>
            </ul>
          </CardContent>
        </Card>

        <div className="flex flex-wrap gap-4 text-sm">
          <Link
            to={`/brief?county=${countyToSlug(county)}`}
            className="inline-flex items-center gap-1.5 text-primary underline"
          >
            <ArrowLeft className="h-4 w-4" /> Back to the {county} County brief
          </Link>
          <Link to="/community-resources" className="text-primary underline">
            Browse the full resource directory
          </Link>
        </div>
      </section>
    </Layout>
  );
}
