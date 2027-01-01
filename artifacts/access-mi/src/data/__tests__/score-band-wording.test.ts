import { describe, expect, it } from "vitest";
import { ZIP_SCORE_BANDS } from "@/data/zipScoreBands";
import { getAccessTier } from "@/lib/health-score";
import { getComparisonLabel } from "@/components/place/CommunitySummary";

// These labels come from fixed cut-offs, so they must not read as a ranking.
const RANK_CLAIM = /(top|bottom)\s+\d+\s*%|percentile|ranks among/i;

describe("threshold-based labels make no percentile or ranking claim", () => {
  it("score bands and access tiers", () => {
    for (const band of ZIP_SCORE_BANDS) expect(band.description).not.toMatch(RANK_CLAIM);
    for (const score of [10, 30, 50, 70, 90]) expect(getAccessTier(score).context).not.toMatch(RANK_CLAIM);
  });

  it("comparison with the Michigan average", () => {
    expect(getComparisonLabel(6, 10, "lower-is-better")).toBe("Over 30% better");
    expect(getComparisonLabel(14, 10, "lower-is-better")).toBe("Over 30% worse");
    expect(getComparisonLabel(14, 10, "higher-is-better")).toBe("Over 30% better");
    expect(getComparisonLabel(6, 10, "higher-is-better")).toBe("Over 30% worse");
  });
});
