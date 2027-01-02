import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import {
  Zap, ArrowLeft, ExternalLink, Sun, Info, DollarSign,
} from "lucide-react";
import Layout from "@/components/layout/Layout";
import Breadcrumbs from "@/components/layout/Breadcrumbs";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { usePageMeta } from "@/hooks/usePageMeta";

const fadeUp = {
  hidden: { opacity: 0, y: 20 },
  visible: (i: number) => ({ opacity: 1, y: 0, transition: { delay: i * 0.08, duration: 0.5 } }),
};

const PROGRAMS = [
  { name: "LIHEAP Michigan", amount: "$183.3M", desc: "Federal Low-Income Home Energy Assistance", eligibility: "Up to 150% FPL", url: "https://www.michigan.gov/mdhhs/assistance-programs/energy", source: "Verified anchor" },
  { name: "MiHER", amount: "$211M", desc: "Michigan Healthy Environment & Resilience - up to $34K/household", eligibility: "Income-eligible households", url: "https://www.michigan.gov/egle/about/featured/miher", source: "Verified anchor" },
  { name: "Michigan Saves", amount: "$96.6M financed", desc: "Green lending for energy efficiency upgrades", eligibility: "All Michigan residents", url: "https://michigansaves.org", source: "Verified anchor" },
  { name: "Weatherization (WAP)", amount: "Varies", desc: "Free home weatherization for low-income households", eligibility: "Up to 200% FPL", url: "https://www.michigan.gov/mdhhs/assistance-programs/weatherization", source: "DOE WAP" },
];

export default function EnergyDeepDivePage() {
  usePageMeta({
    title: "Energy Burden Intelligence - Access Michigan",
    description: "Michigan energy assistance and weatherization programs: LIHEAP, MiHER, Michigan Saves and WAP.",
    path: "/environment/energy",
  });

  return (
    <Layout>
      <Breadcrumbs items={[{ label: "Environment", href: "/environment" }, { label: "Energy Burden" }]} />

      <section className="relative overflow-hidden bg-gradient-to-br from-amber-500/10 via-orange-500/5 to-background py-16 md:py-20">
        <div className="container">
          <motion.div initial="hidden" animate="visible" className="mx-auto max-w-3xl text-center">
            <motion.div variants={fadeUp} custom={0} className="mb-4 inline-flex items-center gap-2 rounded-full bg-amber-500/10 px-4 py-1.5">
              <Zap className="h-4 w-4 text-amber-600" />
              <span className="text-sm font-medium text-amber-600">Energy Burden Intelligence</span>
            </motion.div>
            <motion.h1 variants={fadeUp} custom={1} className="mb-4 text-4xl font-bold text-foreground md:text-5xl">
              Michigan Energy Burden
            </motion.h1>
            <motion.p variants={fadeUp} custom={2} className="text-lg text-muted-foreground">
              Energy assistance and weatherization programs for Michigan households.
            </motion.p>
          </motion.div>
        </div>
      </section>

      <div className="container py-10 space-y-10">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Energy Burden by County</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-muted-foreground">Not available: no confirmed county-level source.</p>
          </CardContent>
        </Card>

        {/* Programs */}
        <div>
          <h2 className="text-lg font-bold text-foreground mb-4">Energy Assistance Programs</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            {PROGRAMS.map(p => (
              <Card key={p.name} className="h-full">
                <CardContent className="py-4">
                  <div className="flex items-start justify-between mb-2">
                    <h3 className="text-sm font-bold text-foreground">{p.name}</h3>
                    <Badge variant="outline" className="text-[10px] font-bold tabular-nums">{p.amount}</Badge>
                  </div>
                  <p className="text-xs text-muted-foreground mb-2">{p.desc}</p>
                  <p className="text-[10px] text-muted-foreground">Eligibility: {p.eligibility}</p>
                  <a href={p.url} target="_blank" rel="noopener noreferrer"
                    className="text-xs text-primary hover:underline mt-2 inline-flex items-center gap-1"
                    aria-label={`${p.name}, opens in new window`}>
                    Learn more <ExternalLink className="h-3 w-3" aria-hidden="true" />
                  </a>
                  <p className="text-[9px] text-muted-foreground/60 mt-1">{p.source}</p>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>

        {/* Solar Potential */}
        <Card className="bg-gradient-to-r from-amber-500/5 to-background border-amber-200/50 dark:border-amber-900/30">
          <CardContent className="py-6">
            <div className="flex items-start gap-3">
              <Sun className="h-5 w-5 text-amber-500 shrink-0 mt-0.5" />
              <div>
                <h3 className="text-sm font-bold text-foreground mb-1">Solar Potential</h3>
                <p className="text-xs text-muted-foreground leading-relaxed">
                  Despite its northern latitude, Michigan has significant solar potential - especially in southern counties.
                  Counties like Oakland and Washtenaw score 7/10 on NREL's solar resource scale. The MiHER program ($211M)
                  and Michigan Saves ($96.6M financed in 2024) make solar more accessible than ever.
                </p>
                <p className="text-[9px] text-muted-foreground/60 mt-1">Source: NREL National Solar Radiation Database · Verified anchors</p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Button asChild variant="outline">
          <Link to="/environment"><ArrowLeft className="mr-1.5 h-3.5 w-3.5" /> Back to Environment</Link>
        </Button>
      </div>
    </Layout>
  );
}
