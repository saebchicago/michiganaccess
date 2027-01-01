/**
 * Captioned screen recordings of the live site, served from public/videos/.
 * Each has a wide cut (<id>.mp4) and a tall cut for phones (<id>-tall.mp4).
 * `steps` says what happens on screen and `captions` repeats the words shown
 * under each picture, in order; together they are the text alternative.
 * Re-record with scripts/demo-videos/ (never edit a video) when a recorded
 * screen changes, and update this file to match.
 */
import { BASE_URL } from "@/config/site";

export const DEMO_RECORDED = "January 2027";
export const DEMO_UPLOAD_DATE = "2027-01-01T12:00:00-05:00";

export interface DemoVideoInfo {
  id: string;
  title: string;
  description: string;
  seconds: number;
  steps: readonly string[];
  captions: readonly string[];
}

export const FIND_CARE_DEMO: DemoVideoInfo = {
  id: "find-care",
  title: "How to search for help",
  description: "A search for a community health center near Dearborn on Find Help.",
  seconds: 25,
  steps: [
    "A title card reads: Find help near you in Michigan. Care, food, housing and mental health. Free, private, no account.",
    'On the Find Help page, the "What kind of help do you need?" menu opens and "Find a Community Health Center (free/low-cost)" is chosen.',
    '"Dearborn" is typed in the city, ZIP code or county box, and the Find Help button is selected.',
    '"Providers near Dearborn" appears with a count of 3, filters, and organization listings with addresses and phone numbers. Those shown include American Indian Health and Family Services of Southeastern MI in Detroit and Western Wayne Family Health Centers in Ecorse.',
    "The page scrolls down through the listings while the crisis bar stays at the top.",
    "An end card reads: accessmi.org/find-care. Independent. No government or health system affiliation.",
  ],
  captions: [
    "Choose the kind of help you need.",
    "Enter a city, ZIP code or county.",
    "Results list providers near that place, with filters.",
    "Crisis help stays at the top of the page.",
  ],
};

export const OPPORTUNITY_DEMO: DemoVideoInfo = {
  id: "opportunity-atlas",
  title: "How to read a local brief",
  description: "The Community Opportunity Atlas brief for Wayne County, its labels and sources.",
  seconds: 28,
  steps: [
    "A title card reads: What stands out in your community? A short local brief with a label on each finding.",
    '"Wayne County" is typed in the Explore a Michigan place box, and the Explore button is selected.',
    "The brief's local unemployment finding is shown: 6.1% for October 2026, preliminary, labeled VERIFIED, with a county comparison labeled MODELED.",
    "The VERIFIED label is opened. It names the source, U.S. Bureau of Labor Statistics Local Area Unemployment Statistics (LAUS), October 2026, and links to the source ledger.",
    '"Why this matters" is opened, showing why the finding matters and how the comparison is calculated.',
    "The page moves to the neighborhood-resolution lenses. Those shown are labeled PENDING, have no figure, and link to a primary source.",
    "An end card reads: accessmi.org/opportunity. Independent. No government or health system affiliation.",
  ],
  captions: [
    "Start with a Michigan place. This example uses Wayne County.",
    "Each finding has a label, such as VERIFIED or MODELED.",
    "Open a label to see the source and its date.",
    "Open Why this matters to read how the comparison is made.",
    "These neighborhood lenses are labeled PENDING.",
    "They show no figure yet. A primary source is linked.",
  ],
};

export const DEMO_VIDEOS: readonly DemoVideoInfo[] = [FIND_CARE_DEMO, OPPORTUNITY_DEMO];

export function demoVideoJsonLd(video: DemoVideoInfo): Record<string, unknown> {
  return {
    "@type": "VideoObject",
    name: video.title,
    description: video.description,
    thumbnailUrl: `${BASE_URL}/videos/${video.id}.jpg`,
    contentUrl: `${BASE_URL}/videos/${video.id}.mp4`,
    uploadDate: DEMO_UPLOAD_DATE,
    duration: `PT${video.seconds}S`,
  };
}
