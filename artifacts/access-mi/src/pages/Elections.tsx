import { useState } from "react";
import {
  Calendar,
  CheckCircle2,
  FileText,
  Users,
  AlertCircle,
  ExternalLink,
} from "lucide-react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import Layout from "@/components/layout/Layout";
import { usePageMeta } from "@/hooks/usePageMeta";

export default function Elections() {
  const [selectedSection, setSelectedSection] = useState<string>("calendar");
  usePageMeta({
    title: "Elections & Civic Access",
    description:
      "Michigan election dates, voter registration, and civic participation resources",
    path: "/elections",
  });

  return (
    <Layout>
      <div className="min-h-screen bg-background">
        {/* Header Section */}
        <div className="border-b bg-muted/30">
          <div className="container max-w-4xl py-12 space-y-4">
            <div className="flex items-center gap-3">
              <Calendar className="h-10 w-10 text-michigan-blue" />
              <h1 className="text-4xl font-bold">Elections & Civic Access</h1>
            </div>
            <p className="text-lg text-muted-foreground max-w-2xl">
              Official Michigan election dates, voter registration tools, and
              civic participation information.
            </p>
          </div>
        </div>

        {/* Main Content */}
        <div className="container max-w-4xl py-12 space-y-12">
          {/* 2026 Michigan Election Calendar */}
          <section className="space-y-6">
            <div className="space-y-2">
              <h2 className="text-3xl font-bold flex items-center gap-2">
                <Calendar className="h-8 w-8" />
                2026 Michigan Election Calendar
              </h2>
              <p className="text-muted-foreground">
                Official election dates for 2026. All 2026 elections listed
                below have been held.
              </p>
            </div>

            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-1">
              {/* Statewide Primary */}
              <Card className="border-l-4 border-l-michigan-blue">
                <CardHeader>
                  <div className="flex items-start justify-between">
                    <div>
                      <CardTitle>Statewide Primary</CardTitle>
                      <CardDescription className="text-base font-semibold text-foreground">
                        Held Tuesday, August 4, 2026
                      </CardDescription>
                    </div>
                    <Badge variant="outline">Held</Badge>
                  </div>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div>
                    <h4 className="font-semibold mb-2">Polling Hours</h4>
                    <p className="text-sm">7:00 AM – 8:00 PM</p>
                  </div>
                  <div>
                    <h4 className="font-semibold mb-2">Early Voting</h4>
                    <p className="text-sm">
                      Saturday, July 25 – Sunday, August 2, 2026
                    </p>
                  </div>
                  <div>
                    <h4 className="font-semibold mb-2">Races on the Ballot</h4>
                    <p className="text-sm">
                      Governor, U.S. Senate, State Legislature, Congress
                    </p>
                  </div>
                  <div className="space-y-1">
                    <h4 className="font-semibold mb-2">Results</h4>
                    <a
                      href="https://www.michigan.gov/sos/elections/election-results-and-data"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-michigan-blue hover:underline flex items-center gap-1 text-sm"
                    >
                      Official results, Michigan Secretary of State{" "}
                      <ExternalLink className="h-3 w-3" />
                    </a>
                  </div>
                </CardContent>
              </Card>

              {/* General Election */}
              <Card className="border-l-4 border-l-michigan-gold">
                <CardHeader>
                  <div className="flex items-start justify-between">
                    <div>
                      <CardTitle>General Election</CardTitle>
                      <CardDescription className="text-base font-semibold text-foreground">
                        Held Tuesday, November 3, 2026
                      </CardDescription>
                    </div>
                    <Badge variant="outline" className="bg-michigan-gold/10">
                      Held
                    </Badge>
                  </div>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div>
                    <h4 className="font-semibold mb-2">Polling Hours</h4>
                    <p className="text-sm">7:00 AM – 8:00 PM</p>
                  </div>
                  <div>
                    <h4 className="font-semibold mb-2">Early Voting</h4>
                    <p className="text-sm">
                      Saturday, October 24 – Sunday, November 1, 2026
                    </p>
                  </div>
                  <div>
                    <h4 className="font-semibold mb-2">Races on the Ballot</h4>
                    <p className="text-sm">
                      Governor, Attorney General, Secretary of State, State
                      Legislature, Congress, 2 Michigan Supreme Court Justices
                    </p>
                  </div>
                  <div className="space-y-1">
                    <h4 className="font-semibold mb-2">Results</h4>
                    <a
                      href="https://www.michigan.gov/sos/elections/election-results-and-data"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-michigan-blue hover:underline flex items-center gap-1 text-sm"
                    >
                      Official results, Michigan Secretary of State{" "}
                      <ExternalLink className="h-3 w-3" />
                    </a>
                  </div>
                </CardContent>
              </Card>

              {/* Special Election */}
              <Card className="border-l-4 border-l-red-500">
                <CardHeader>
                  <div className="flex items-start justify-between">
                    <div>
                      <CardTitle>
                        Special Election – 35th Senate District
                      </CardTitle>
                      <CardDescription className="text-base font-semibold text-foreground">
                        Primary: February 3, 2026. General: May 5, 2026
                      </CardDescription>
                    </div>
                    <Badge variant="outline" className="bg-red-50">
                      Held
                    </Badge>
                  </div>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div>
                    <h4 className="font-semibold mb-2">About This Election</h4>
                    <p className="text-sm">
                      Seat vacated by Rep. Kristen McDonald Rivet. Governor
                      Whitmer called the special primary for February 3, 2026
                      and the special general election for May 5, 2026. Both
                      have been held; the winner serves the remainder of the
                      term ending January 2027.
                    </p>
                  </div>
                  <div className="space-y-1">
                    <h4 className="font-semibold mb-2">Sources & Results</h4>
                    <a
                      href="https://www.michigan.gov/whitmer/news/press-releases/2025/08/29/governor-whitmer-calls-for-special-election-to-fill-vacant-senate-seat"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-michigan-blue hover:underline flex items-center gap-1 text-sm"
                    >
                      Governor's call for the special election{" "}
                      <ExternalLink className="h-3 w-3" />
                    </a>
                    <a
                      href="https://www.michigan.gov/sos/elections/election-results-and-data"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-michigan-blue hover:underline flex items-center gap-1 text-sm"
                    >
                      Official results, Michigan Secretary of State{" "}
                      <ExternalLink className="h-3 w-3" />
                    </a>
                  </div>
                </CardContent>
              </Card>
            </div>

            <div className="rounded-lg bg-blue-50 border border-blue-200 p-4 space-y-2">
              <div className="flex gap-2">
                <AlertCircle className="h-5 w-5 text-blue-600 flex-shrink-0 mt-0.5" />
                <div className="space-y-1">
                  <p className="font-semibold text-sm text-blue-900">
                    Data Sources
                  </p>
                  <p className="text-sm text-blue-800">
                    Michigan Secretary of State, Bridge Michigan, Detroit Free
                    Press
                  </p>
                </div>
              </div>
            </div>

            <div className="rounded-lg bg-amber-50 border border-amber-200 p-4">
              <p className="text-sm text-amber-900">
                <strong>Disclaimer:</strong> Access Michigan does not endorse
                any candidate or party. All information is sourced from official
                public records.
              </p>
            </div>
          </section>

          <Separator />

          {/* Voter Tools Section */}
          <section className="space-y-6">
            <div className="space-y-2">
              <h2 className="text-3xl font-bold flex items-center gap-2">
                <CheckCircle2 className="h-8 w-8" />
                Register, Check, Vote
              </h2>
              <p className="text-muted-foreground">
                Official Michigan voter resources and tools
              </p>
            </div>

            <div className="grid gap-4 md:grid-cols-2">
              {/* Voter Registration Check */}
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Users className="h-5 w-5" />
                    Check My Registration
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <p className="text-sm text-muted-foreground">
                    Verify your voter registration status on the Michigan Voter
                    Information Center (MVIC).
                  </p>
                  <Button
                    asChild
                    className="w-full bg-michigan-blue hover:bg-michigan-blue/90"
                  >
                    <a
                      href="https://mvic.sos.state.mi.us/Voter/Index"
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      Check Registration{" "}
                      <ExternalLink className="h-4 w-4 ml-2" />
                    </a>
                  </Button>
                </CardContent>
              </Card>

              {/* Find Polling Place */}
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Calendar className="h-5 w-5" />
                    Find My Polling Place
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <p className="text-sm text-muted-foreground">
                    Locate your polling place or early voting site by entering
                    your address.
                  </p>
                  <Button
                    asChild
                    className="w-full bg-michigan-blue hover:bg-michigan-blue/90"
                  >
                    <a
                      href="https://mvic.sos.state.mi.us/Voter/Index"
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      Find Polling Place{" "}
                      <ExternalLink className="h-4 w-4 ml-2" />
                    </a>
                  </Button>
                </CardContent>
              </Card>

              {/* Request Absentee Ballot */}
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <FileText className="h-5 w-5" />
                    Request Absentee Ballot
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <p className="text-sm text-muted-foreground">
                    All Michigan registered voters may request an absentee
                    ballot – no reason required.
                  </p>
                  <Button
                    asChild
                    className="w-full bg-michigan-blue hover:bg-michigan-blue/90"
                  >
                    <a
                      href="https://mvic.sos.state.mi.us/AbsenteeVoter/Index"
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      Request Ballot <ExternalLink className="h-4 w-4 ml-2" />
                    </a>
                  </Button>
                </CardContent>
              </Card>

              {/* Voter Registration */}
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Users className="h-5 w-5" />
                    Register to Vote
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <p className="text-sm text-muted-foreground">
                    Register online up to 15 days before the election, or
                    in-person on Election Day.
                  </p>
                  <Button
                    asChild
                    className="w-full bg-michigan-blue hover:bg-michigan-blue/90"
                  >
                    <a
                      href="https://mvic.sos.state.mi.us/RegisterVoter/Index"
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      Register to Vote <ExternalLink className="h-4 w-4 ml-2" />
                    </a>
                  </Button>
                </CardContent>
              </Card>
            </div>
          </section>

          <Separator />

          {/* Government Transparency Section */}
          <section className="space-y-6">
            <div className="space-y-2">
              <h2 className="text-3xl font-bold flex items-center gap-2">
                <FileText className="h-8 w-8" />
                Government Records & FOIA
              </h2>
              <p className="text-muted-foreground">
                Access public records and government transparency tools
              </p>
            </div>

            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              {/* State FOIA Portal */}
              <Card>
                <CardHeader>
                  <CardTitle className="text-lg">State FOIA Portal</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <p className="text-sm text-muted-foreground">
                    Submit or search public records requests to Michigan state
                    agencies.
                  </p>
                  <Button asChild variant="outline" className="w-full">
                    <a
                      href="https://www.michigan.gov/sos"
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      Access Portal <ExternalLink className="h-4 w-4 ml-2" />
                    </a>
                  </Button>
                  <Badge variant="secondary" className="w-full justify-center">
                    Michigan Secretary of State
                  </Badge>
                </CardContent>
              </Card>

              {/* FOIA Rights */}
              <Card>
                <CardHeader>
                  <CardTitle className="text-lg">
                    Know Your FOIA Rights
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <p className="text-sm text-muted-foreground">
                    Understand your right to request public records from
                    Michigan government agencies.
                  </p>
                  <Button asChild variant="outline" className="w-full">
                    <a
                      href="https://www.michigan.gov/ag/consumer-protection/citizen-guide-to-foia"
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      Learn More <ExternalLink className="h-4 w-4 ml-2" />
                    </a>
                  </Button>
                  <Badge variant="secondary" className="w-full justify-center">
                    Michigan AG
                  </Badge>
                </CardContent>
              </Card>

              {/* Transparency Portal */}
              <Card>
                <CardHeader>
                  <CardTitle className="text-lg">
                    State Transparency Portal
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <p className="text-sm text-muted-foreground">
                    Search state spending, contracts, and employee salary data.
                  </p>
                  <Button asChild variant="outline" className="w-full">
                    <a
                      href="https://www.michigan.gov/transparency"
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      View Data <ExternalLink className="h-4 w-4 ml-2" />
                    </a>
                  </Button>
                  <Badge variant="secondary" className="w-full justify-center">
                    State of Michigan
                  </Badge>
                </CardContent>
              </Card>
            </div>

            <div className="rounded-lg bg-amber-50 border border-amber-200 p-4">
              <p className="text-sm text-amber-900">
                <strong>Note:</strong> Access Michigan facilitates access to
                official public records tools. We do not process, store, or
                respond to FOIA requests directly.
              </p>
            </div>
          </section>

          <Separator />

          {/* Footer Information */}
          <section className="space-y-4 py-6 border-t text-center text-sm text-muted-foreground">
            <p>
              For the most current election information, visit the{" "}
              <a
                href="https://www.michigan.gov/sos"
                target="_blank"
                rel="noopener noreferrer"
                className="text-michigan-blue hover:underline"
              >
                Michigan Secretary of State
              </a>
              .
            </p>
            <p>
              Access Michigan does not endorse any candidate, officeholder, or
              party.
            </p>
          </section>
        </div>
      </div>
    </Layout>
  );
}
