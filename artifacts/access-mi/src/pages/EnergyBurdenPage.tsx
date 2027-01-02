import { motion } from "framer-motion";
import { Link } from "react-router-dom";
import { Zap } from "lucide-react";
import Layout from "@/components/layout/Layout";
import Breadcrumbs from "@/components/layout/Breadcrumbs";
import EnergyBurdenMap from "@/components/dashboard/EnergyBurdenMap";
import { usePageMeta } from "@/hooks/usePageMeta";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

// County burden, cost and summary figures are withheld, as on the energy map:
// no confirmed county-level source for them could be found.

export default function EnergyBurdenPage() {
  usePageMeta({
    title: "Energy Burden Dashboard - Access Michigan",
    description:
      "County energy burden is not available: no confirmed source. See county household income from the Census ACS and links to energy assistance programs.",
    path: "/energy-burden",
  });

  return (
    <Layout>
      <Breadcrumbs
        items={[
          { label: "Data & Insights", href: "/data-and-insights" },
          { label: "Energy Burden" },
        ]}
      />

      <div className="container mx-auto px-4 py-8 space-y-8">
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
        >
          <Badge variant="outline" className="mb-2">
            <Zap className="mr-1 h-3 w-3" /> Environmental Justice
          </Badge>
          <h1 className="text-2xl md:text-3xl font-bold text-foreground">
            Who can't afford to keep the lights on.
          </h1>
          <p className="text-muted-foreground mt-2 max-w-2xl">
            This page cannot answer that by county yet. County household income
            and assistance links are below.
          </p>
        </motion.div>

        <Card>
          <CardContent className="py-6 sm:pt-6 space-y-2">
            <h2 className="text-base font-semibold text-foreground">
              County energy burden
            </h2>
            <p className="text-sm text-muted-foreground">
              Not available: county energy burden has no confirmed source.
              County energy costs and burden summaries are withheld too.
            </p>
            <p className="text-sm">
              <Link to="/environment/energy" className="text-primary underline">
                Energy assistance programs
              </Link>
            </p>
          </CardContent>
        </Card>

        <EnergyBurdenMap />
      </div>
    </Layout>
  );
}
