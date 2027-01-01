/**
 * Captioned screen recordings of the live site, served from public/videos/.
 * `captions` repeats the words burned into each picture, in order, and is the
 * text alternative. Re-record with scripts/demo-videos/ (never edit a video)
 * when a recorded screen changes, and update this list to match.
 */
import { BASE_URL } from "@/config/site";

export const DEMO_RECORDED = "January 2027";
const UPLOAD_DATE = "2027-01-01";

export interface DemoVideoInfo {
  id: string;
  title: string;
  description: string;
  seconds: number;
  captions: readonly string[];
}

export const FIND_CARE_DEMO: DemoVideoInfo = {
  id: "find-care",
  title: "How to search for help",
  description: "A search for a community health center near Dearborn on Find Help.",
  seconds: 25,
  captions: [
    "Find help near you in Michigan. Care, food, housing and mental health. Free, private, no account.",
    "Choose the kind of help you need.",
    "Enter a city, ZIP code or county.",
    "Results list providers near you, with filters to narrow them.",
    "Crisis lines stay one tap away: 988 and 211.",
    "accessmi.org/find-care. Independent. No government or health system affiliation.",
  ],
};

export const OPPORTUNITY_DEMO: DemoVideoInfo = {
  id: "opportunity-atlas",
  title: "How to read a local brief",
  description: "The Community Opportunity Atlas brief for Wayne County and its labels.",
  seconds: 28,
  captions: [
    "What stands out in your community? A short local brief with a label on each finding.",
    "Start with a Michigan place. This example uses Wayne County.",
    "The brief lists local signals for that place.",
    "Each finding carries a label, such as VERIFIED or MODELED.",
    "Open Why this matters to read how the comparison is made.",
    "PENDING items show no figure yet. A primary source is linked.",
    "accessmi.org/opportunity. Independent. No government or health system affiliation.",
  ],
};

export const DATA_SOURCES_DEMO: DemoVideoInfo = {
  id: "data-sources",
  title: "How to check where data comes from",
  description: "Known limits and feed details on the Data Sources page.",
  seconds: 23,
  captions: [
    "Where the data comes from. See the publishers, update schedules and known limits.",
    "The site lists the public data feeds it draws on.",
    "Start with the known limits: open What is still pending.",
    "Each feed shows its publisher and how often it updates.",
    "Open a feed to read the details.",
    "accessmi.org/data-sources. Independent. No government or health system affiliation.",
  ],
};

export function demoVideoJsonLd(video: DemoVideoInfo): Record<string, unknown> {
  return {
    "@type": "VideoObject",
    name: video.title,
    description: video.description,
    thumbnailUrl: `${BASE_URL}/videos/${video.id}.jpg`,
    contentUrl: `${BASE_URL}/videos/${video.id}.mp4`,
    uploadDate: UPLOAD_DATE,
    duration: `PT${video.seconds}S`,
  };
}
