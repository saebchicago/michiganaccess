import { ExternalLink, Info } from "lucide-react";
import { Link } from "react-router-dom";
import Layout from "@/components/layout/Layout";
import Breadcrumbs from "@/components/layout/Breadcrumbs";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { usePageMeta } from "@/hooks/usePageMeta";

// This page used to chart quality scores, Leapfrog grades and accreditation
// badges read from the Supabase `facilities` and `quality_metrics` tables.
// Those values were placeholders with no named source (the metrics rows were
// labelled "demo data"), so they are retired. Until a sourced ingest exists,
// the page sends readers to the publishers' own lookups.
export default function QualityRatingsPage() {
  usePageMeta({
    title: "Quality Ratings",
    description:
      "Where to look up official quality and safety ratings for Michigan hospitals.",
    path: "/quality",
    jsonLd: {
      "@type": "WebPage",
      name: "Quality Ratings - Access Michigan",
      description:
        "Official sources for Michigan hospital quality and safety ratings.",
      url: "https://accessmi.org/quality",
    },
  });

  return (
    <Layout>
      <section className="border-b border-border bg-muted/30">
        <div className="container max-w-3xl py-10">
          <Breadcrumbs
            items={[
              { label: "Services", href: "/find-care" },
              { label: "Quality Ratings" },
            ]}
          />
          <h1 className="mt-4 text-3xl font-bold tracking-tight text-foreground">
            Hospital Quality & Safety Ratings
          </h1>
          <p className="mt-3 text-lg text-muted-foreground">
            Access Michigan does not publish its own hospital ratings. Use the
            official lookups below to check a hospital.
          </p>
        </div>
      </section>

      <div className="container max-w-3xl space-y-6 py-10">
        <div
          role="note"
          className="flex items-start gap-3 rounded-md border border-border bg-muted/40 px-4 py-3 text-sm text-muted-foreground"
        >
          <Info className="mt-0.5 h-4 w-4 flex-shrink-0" aria-hidden="true" />
          <p>
            This page previously showed quality scores, safety grades and
            accreditation badges. Those values were placeholders and did not
            come from CMS, Leapfrog or any accrediting body. They were removed
            on December 26, 2026 and will return only with a named source.
          </p>
        </div>

        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Medicare Care Compare</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 text-sm text-muted-foreground">
            <p>
              The federal lookup for hospital star ratings, patient experience
              surveys, readmissions and other quality measures, published by
              the Centers for Medicare & Medicaid Services.
            </p>
            <a
              href="https://www.medicare.gov/care-compare/"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 font-medium text-primary hover:underline"
            >
              <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
              Open Care Compare on medicare.gov
            </a>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-lg">
              Leapfrog Hospital Safety Grade
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 text-sm text-muted-foreground">
            <p>
              Letter grades for hospital patient safety, published by The
              Leapfrog Group, an independent nonprofit.
            </p>
            <a
              href="https://www.hospitalsafetygrade.org/"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 font-medium text-primary hover:underline"
            >
              <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
              Open hospitalsafetygrade.org
            </a>
          </CardContent>
        </Card>

        <p className="text-sm text-muted-foreground">
          Looking for a place to get care?{" "}
          <Link to="/find-care" className="text-primary hover:underline">
            Find care near you
          </Link>{" "}
          or open the{" "}
          <Link to="/health-map" className="text-primary hover:underline">
            health map
          </Link>
          . How this site handles data is on the{" "}
          <Link to="/methodology" className="text-primary hover:underline">
            methodology page
          </Link>
          .
        </p>
      </div>
    </Layout>
  );
}
