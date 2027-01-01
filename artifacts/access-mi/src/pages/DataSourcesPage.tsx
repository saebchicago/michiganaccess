import { motion } from "framer-motion";
import { Database, ExternalLink } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import Layout from "@/components/layout/Layout";
import Breadcrumbs from "@/components/layout/Breadcrumbs";
import DemoVideo from "@/components/shared/DemoVideo";
import { DATA_SOURCES_DEMO, demoVideoJsonLd } from "@/config/demoVideos";
import { usePageMeta } from "@/hooks/usePageMeta";
import readingNotes from "@/data/catalog-reading-notes.json";
import pendingItems from "@/data/catalog-pending-items.json";
import AnimatedCounter from "@/components/ui/AnimatedCounter";
import {
  DATA_SOURCE_DISPLAY,
  DATA_SOURCE_BREAKDOWN,
  DATA_PUBLISHER_COUNT,
} from "@/config/platformConstants";
import {
  SOURCES_BY_CATEGORY as SOURCES,
  SOURCES_REGISTRY,
} from "@/data/sourcesRegistry";
import facilitiesData from "@/data/verifiedHealthFacilities.json";

const FACILITY_ORGS = new Set(["CMS", "HRSA"]);
const facilityFetchedAt = new Date(
  facilitiesData.provenance.fetched_at,
).toLocaleDateString("en-US", {
  year: "numeric",
  month: "short",
  day: "numeric",
});

export default function DataSourcesPage() {
  usePageMeta({
    title: "Data Sources - Access Michigan",
    description: `${DATA_SOURCE_DISPLAY} public data feeds (${DATA_SOURCE_BREAKDOWN.federal} federal, ${DATA_SOURCE_BREAKDOWN.state} state, ${DATA_SOURCE_BREAKDOWN.nonprofit} nonprofit) from ${DATA_PUBLISHER_COUNT} publishers used across Access Michigan. Browse publishers, update schedules and access notes.`,
    path: "/data-sources",
    jsonLd: {
      "@type": "WebPage",
      name: "Data Sources",
      video: demoVideoJsonLd(DATA_SOURCES_DEMO),
    },
  });

  const totalSources = SOURCES_REGISTRY.length;

  return (
    <Layout>
      <Breadcrumbs items={[{ label: "Data Sources" }]} />
      <section className="bg-gradient-to-b from-primary/5 to-background py-14">
        <div className="container max-w-4xl text-center">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
          >
            <Badge
              variant="outline"
              className="mb-3 text-xs uppercase tracking-wider border-primary/30 text-primary"
            >
              Transparency
            </Badge>
            <h1 className="text-3xl font-bold tracking-tight text-foreground md:text-4xl">
              <AnimatedCounter value={totalSources} className="text-primary" />{" "}
              Public Data Sources
            </h1>
            <p className="text-muted-foreground mt-3 max-w-xl mx-auto">
              Browse the publisher, update schedule and access notes for each feed.
            </p>
            <p className="text-xs text-muted-foreground/80 mt-2 max-w-xl mx-auto">
              {totalSources} distinct feeds published by {DATA_PUBLISHER_COUNT}{" "}
              organizations - several publishers ship more than one dataset, so
              the two numbers differ by design.{" "}
              <a href="/data/source-catalog.json" className="underline">Download the source catalog (JSON)</a>.{" "}
              <a href="#reading-notes" className="underline">How to read and reuse these data</a>.{" "}
              <a href="#pending-items" className="underline">What is still pending</a>.
            </p>
          </motion.div>
        </div>
      </section>

      <div className="container max-w-4xl py-10 space-y-10">
        <DemoVideo video={DATA_SOURCES_DEMO} />
        <section id="reading-notes" aria-labelledby="reading-notes-title" className="space-y-3">
          <h2 id="reading-notes-title" className="text-lg font-bold">How to read and reuse these data</h2>
          <dl className="space-y-3 text-sm">
            {readingNotes.map((note) => (
              <div key={note.id} id={note.id}>
                <dt className="font-semibold">{note.title}</dt>
                <dd className="text-muted-foreground">{note.text}</dd>
              </div>
            ))}
          </dl>
        </section>
        <section id="pending-items" aria-labelledby="pending-items-title" className="space-y-3">
          <h2 id="pending-items-title" className="text-lg font-bold">What is still pending</h2>
          <p className="text-sm text-muted-foreground">
            Known limits we have not fixed yet. Items marked for automated readers
            describe how software and AI agents should treat these files.
          </p>
          <ol className="space-y-3 text-sm list-decimal pl-5">
            {pendingItems.map((item) => (
              <li key={item.id} id={`pending-${item.id}`}>
                <span className="font-semibold">{item.title}</span>
                {item.audience === "agents" && (
                  <Badge variant="outline" className="ml-2 text-[10px]">For automated readers</Badge>
                )}
                <p className="text-muted-foreground">{item.text}</p>
              </li>
            ))}
          </ol>
          <p className="text-xs text-muted-foreground">Reviewed {pendingItems[0]?.reviewed}.</p>
        </section>
        {Object.entries(SOURCES).map(([category, sources]) => (
          <section key={category}>
            <h2 className="text-lg font-bold text-foreground mb-4 flex items-center gap-2">
              <Database className="h-5 w-5 text-primary" /> {category}
              <Badge variant="secondary" className="text-[10px]">
                {sources.length}
              </Badge>
            </h2>
            <div className="space-y-1">
              {sources.map((src) => (
                <details
                  key={src.name}
                  className="group rounded-lg border border-border"
                >
                  <summary className="flex items-center justify-between gap-3 px-4 py-2.5 cursor-pointer hover:bg-muted/50 transition-colors list-none">
                    <span className="text-sm font-medium text-foreground">
                      {src.name}
                    </span>
                    <div className="flex items-center gap-2 shrink-0">
                      <Badge variant="outline" className="text-[8px]">
                        {src.org}
                      </Badge>
                      <span className="text-[9px] text-muted-foreground">
                        {src.frequency}
                      </span>
                      <svg
                        className="h-3 w-3 text-muted-foreground transition-transform group-open:rotate-180"
                        fill="none"
                        viewBox="0 0 24 24"
                        stroke="currentColor"
                      >
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeWidth={2}
                          d="M19 9l-7 7-7-7"
                        />
                      </svg>
                    </div>
                  </summary>
                  <div className="px-4 pb-2.5 border-t border-border/50">
                    <p className="text-xs text-muted-foreground mt-2">
                      Powers: {src.powers}
                    </p>
                    {src.urlNote && <p className="mt-2 text-xs">{src.urlNote}</p>}
                    {src.attributionUnverified && (
                      <p className="mt-2 text-xs">Publisher attribution awaits confirmation.</p>
                    )}
                    {FACILITY_ORGS.has(src.org) && (
                      <p className="text-[10px] text-muted-foreground mt-1">
                        Last fetched: {facilityFetchedAt}
                      </p>
                    )}
                    <a
                      href={src.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-[10px] text-primary hover:underline flex items-center gap-0.5 mt-1"
                    >
                      {src.url} <ExternalLink className="h-2.5 w-2.5" />
                    </a>
                  </div>
                </details>
              ))}
            </div>
          </section>
        ))}
      </div>
    </Layout>
  );
}
