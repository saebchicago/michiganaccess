import SisterProjectLinks from "@/components/shared/SisterProjectLinks";
import { useState } from "react";
import { motion } from "framer-motion";
import { useTranslation } from "react-i18next";
import {
  Heart,
  Baby,
  Ribbon,
  Activity,
  MapPin,
  Stethoscope,
} from "lucide-react";
import Layout from "@/components/layout/Layout";
import { usePageMeta } from "@/hooks/usePageMeta";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Link } from "react-router-dom";
import Breadcrumbs from "@/components/layout/Breadcrumbs";

const fadeUp = {
  hidden: { opacity: 0, y: 16 },
  visible: (i: number) => ({
    opacity: 1,
    y: 0,
    transition: { delay: i * 0.05, duration: 0.3 },
  }),
};

interface Pathway {
  key: string;
  label: string;
  icon: typeof Heart;
  color: string;
  bgColor: string;
  description: string;
  specialties: string[];
  services: string[];
  supportServices: string[];
}

const pathways: Pathway[] = [
  {
    key: "diabetes",
    label: "Diabetes Care",
    icon: Activity,
    color: "text-michigan-teal-deep",
    bgColor: "bg-michigan-teal/10",
    description:
      "Endocrinology, diabetes education, nutrition counseling, and community support.",
    specialties: ["Endocrinology", "Internal Medicine", "Family Medicine"],
    services: [
      "Diabetes Management",
      "Chronic Disease Management",
      "Laboratory",
      "Nutrition Counseling",
    ],
    supportServices: [
      "Nutrition Education",
      "Chronic Disease Self-Management",
      "Community Health Workers",
    ],
  },
  {
    key: "cancer",
    label: "Cancer Care",
    icon: Ribbon,
    color: "text-michigan-coral-deep",
    bgColor: "bg-michigan-coral/10",
    description:
      "Oncology, treatment services, support groups, and financial help for cancer care.",
    specialties: [
      "Oncology",
      "Surgical Oncology",
      "Radiation Oncology",
      "Hematology",
    ],
    services: [
      "Cancer Treatment",
      "Chemotherapy",
      "Radiation Therapy",
      "Surgical Services",
      "Imaging",
    ],
    supportServices: [
      "Support Groups",
      "Social Work",
      "Palliative Care",
      "Patient Navigation",
    ],
  },
  {
    key: "pregnancy",
    label: "Pregnancy & Maternity",
    icon: Baby,
    color: "text-michigan-gold-deep",
    bgColor: "bg-michigan-gold/10",
    description:
      "OB/GYN care, prenatal care, and postpartum support.",
    specialties: [
      "Obstetrics/Gynecology",
      "OB/GYN",
      "Family Medicine",
      "Pediatrics",
    ],
    services: [
      "Maternity Care",
      "Labor & Delivery",
      "Prenatal Care",
      "Women's Health",
      "Newborn Care",
    ],
    supportServices: [
      "WIC",
      "Breastfeeding Support",
      "Prenatal Classes",
      "Doula Services",
    ],
  },
];


export default function HealthConditionsPage() {
  const { t } = useTranslation();
  usePageMeta({
    title: "Health Conditions",
    description:
      "Find specialized care pathways for diabetes, heart disease, cancer, maternal health, and more across Michigan.",
    path: "/conditions",
    jsonLd: {
      "@type": "MedicalWebPage",
      name: "Health Conditions - Access Michigan",
      about: {
        "@type": "MedicalCondition",
        name: "Common health conditions in Michigan",
      },
      url: "https://accessmi.org/conditions",
    },
  });
  const [activePathway, setActivePathway] = useState("diabetes");

  const pw = pathways.find((p) => p.key === activePathway)!;

  return (
    <Layout>
      <div className="container pt-6">
        <Breadcrumbs
          items={[
            { label: "Services", href: "/find-care" },
            { label: "Health Conditions" },
          ]}
        />
      </div>
      <section className="bg-gradient-to-b from-primary/5 to-background py-10 lg:py-16">
        <div className="container max-w-4xl text-center">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
          >
            <span className="mb-4 inline-block rounded-full bg-primary/10 px-4 py-1.5 text-xs font-semibold uppercase tracking-wider text-primary">
              {t("conditions.badge")}
            </span>
          </motion.div>
          <motion.h1
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1 }}
            className="mb-3 text-3xl font-bold text-foreground lg:text-5xl"
          >
            {t("conditions.title")}
          </motion.h1>
          <motion.p
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.2 }}
            className="mx-auto max-w-2xl text-lg text-muted-foreground"
          >
            {t("conditions.subtitle")}
          </motion.p>
        </div>
      </section>

      <div className="container max-w-6xl py-8 space-y-8">
        {/* Pathway selector */}
        <div className="grid gap-4 sm:grid-cols-3">
          {pathways.map((p, i) => (
            <motion.div
              key={p.key}
              initial="hidden"
              whileInView="visible"
              viewport={{ once: true }}
              variants={fadeUp}
              custom={i}
            >
              <Card
                className={`cursor-pointer transition-all ${activePathway === p.key ? "ring-2 ring-primary" : "hover:bg-muted/50"}`}
                onClick={() => setActivePathway(p.key)}
              >
                <CardContent className="flex items-center gap-4 py-4">
                  <div
                    className={`flex h-12 w-12 items-center justify-center rounded-xl ${p.bgColor}`}
                  >
                    <p.icon className={`h-6 w-6 ${p.color}`} />
                  </div>
                  <div>
                    <h2 className="font-semibold text-foreground">{p.label}</h2>
                    <p className="text-xs text-muted-foreground line-clamp-2">
                      {p.description}
                    </p>
                  </div>
                </CardContent>
              </Card>
            </motion.div>
          ))}
        </div>

        {/* This page lists no facilities or clinicians. It used to rank a
            hand-entered facility table and show seeded clinician profiles;
            neither was sourced. Locations now live on the Health Map and
            county pages, which draw on CMS and HRSA lists. */}
        <div className="grid gap-4 md:grid-cols-3">
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="flex items-center gap-2 text-base">
                <Stethoscope className="h-4 w-4 text-primary" />
                Care to ask about
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="flex flex-wrap gap-1.5">
                {pw.specialties.map((s) => (
                  <Badge key={s} variant="secondary" className="text-xs">
                    {s}
                  </Badge>
                ))}
              </div>
              <ul className="space-y-1 text-sm text-muted-foreground">
                {pw.services.map((s) => (
                  <li key={s}>{s}</li>
                ))}
              </ul>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="flex items-center gap-2 text-base">
                <Heart className="h-4 w-4 text-primary" />
                {t("conditions.supportServices")}
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <ul className="space-y-1 text-sm text-foreground">
                {pw.supportServices.map((s) => (
                  <li key={s}>{s}</li>
                ))}
              </ul>
              <p className="text-xs text-muted-foreground">
                Ask your clinic or health plan which of these they offer, or
                call or text 211 to find local programs.
              </p>
            </CardContent>
          </Card>

          <Card className="border-primary/20">
            <CardHeader className="pb-2">
              <CardTitle className="flex items-center gap-2 text-base">
                <MapPin className="h-4 w-4 text-primary" />
                {t("conditions.needHelp")}
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <p className="text-xs text-muted-foreground">
                {t("conditions.needHelpDesc")} Hospitals and community health
                centers come from CMS and HRSA lists. Community health centers
                charge on a sliding scale and serve people regardless of
                ability to pay.
              </p>
              <div className="flex flex-wrap gap-2">
                <Link to="/health-map">
                  <Button size="sm" variant="outline" className="text-xs">
                    Health Map
                  </Button>
                </Link>
                <Link to="/find-care">
                  <Button size="sm" variant="outline" className="text-xs">
                    Find Care
                  </Button>
                </Link>
                <Link to="/financial-help">
                  <Button size="sm" variant="outline" className="text-xs">
                    Financial Help
                  </Button>
                </Link>
              </div>
            </CardContent>
          </Card>
        </div>

        <div className="mt-10">
          <SisterProjectLinks
            links={[
              {
                project: "ConditionMap",
                path: "/conditions",
                label: "Condition evidence and treatment landscape",
                why: "AccessMI shows where care is in Michigan. ConditionMap covers burden, evidence, trials, and treatment for each condition.",
              },
              {
                project: "ConditionMap",
                path: "/insurance-access",
                label: "Prior authorization, step therapy, and appeals",
                why: "Plain-language guide to insurance barriers that sit between finding a provider and getting treated.",
              },
              {
                project: "Values in Care",
                path: "/eol-care",
                label: "Values in serious illness and end-of-life care",
                why: "Source-cited reference on how faith and cultural values shape palliative, hospice, and end-of-life decisions.",
              },
              {
                project: "Values in Care",
                path: "/caregivers",
                label: "Dementia and caregiver support",
                why: "For families coordinating care, keeping the person's own voice at the center.",
              },
            ]}
          />
        </div>
      </div>
    </Layout>
  );
}
