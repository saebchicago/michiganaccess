// netlify/functions/outage-proxy.mjs
//
// Ported from .migration-backup/supabase/functions/outage-proxy, keeping the
// response shape ({ zones, meta: { source, timestamp, totalAffected,
// activeOutageCount, refreshInterval } }) that src/hooks/useOutageData.ts
// reads.
//
// What the original actually did: it requested the DTE and Consumers Kubra
// StormCenter endpoints, but its parser never produced a zone (every branch
// returned an empty list), so it always fell through to generateDemoData(),
// a simulated outage map seeded from county names and the hour, labelled
// meta.source = "demo". useOutageData discards anything that is not
// source "live", so residents never saw it.
//
// This port does not carry the simulator: AccessMI does not generate
// fabricated outage counts, even ones the client would discard. With no
// working live parser there is also nothing to gain from calling Kubra, so
// the function answers honestly that no live statewide feed is available.
// Live Consumers Energy county counts are served by consumers-outages.js.
// Adding a real Kubra parser is follow-up work; it would go here.

import { json } from "./_shared/http.mjs";
import { guardGet } from "./_shared/upstream.mjs";

export async function handle(req, deps = {}) {
  const g = guardGet(req, deps.env);
  if (g.response) return g.response;
  return json(
    200,
    {
      zones: [],
      meta: {
        source: "unavailable",
        timestamp: new Date().toISOString(),
        totalAffected: 0,
        activeOutageCount: 0,
        refreshInterval: 900,
        note: "No live statewide outage feed is parsed yet. See consumers-outages for live Consumers Energy county counts.",
      },
    },
    { ...g.cors, "Cache-Control": "public, max-age=900" },
  );
}

export default (req) => handle(req);
