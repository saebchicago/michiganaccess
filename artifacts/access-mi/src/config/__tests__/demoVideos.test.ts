import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { DEMO_UPLOAD_DATE, DEMO_VIDEOS } from "@/config/demoVideos";

const root = resolve(__dirname, "../../..");
const read = (file: string) => readFileSync(resolve(root, file));

/** Duration from the MP4 movie header, so the test needs no ffprobe. */
function mp4Seconds(file: Buffer): number {
  const start = file.indexOf("mvhd") + 4;
  expect(start).toBeGreaterThan(3);
  expect(file[start]).toBe(0); // version 0 header
  return file.readUInt32BE(start + 16) / file.readUInt32BE(start + 12);
}

describe("demo videos", () => {
  it("carries an upload date with a time zone", () => {
    expect(DEMO_UPLOAD_DATE).toMatch(/T\d{2}:\d{2}:\d{2}(Z|[+-]\d{2}:\d{2})$/);
  });

  const tours = read("scripts/demo-videos/tours.cjs").toString("utf8");

  describe.each(DEMO_VIDEOS)("$id", (video) => {
    it.each(["", "-tall"])("has a poster and a video of the stated length (%s)", (cut) => {
      const jpg = read(`public/videos/${video.id}${cut}.jpg`);
      expect(jpg.subarray(0, 2).toString("hex")).toBe("ffd8");
      const mp4 = read(`public/videos/${video.id}${cut}.mp4`);
      expect(mp4.length).toBeLessThan(3_000_000);
      expect(Math.abs(mp4Seconds(mp4) - video.seconds)).toBeLessThanOrEqual(1);
      expect(video.seconds).toBeGreaterThanOrEqual(10);
      expect(video.seconds).toBeLessThanOrEqual(90);
    });

    it("has a text alternative whose captions match the recorder", () => {
      expect(video.steps.length).toBeGreaterThanOrEqual(3);
      expect(video.captions.length).toBeGreaterThanOrEqual(3);
      for (const caption of video.captions) {
        expect(tours).toContain(`t.caption("${caption}")`);
      }
    });
  });
});
