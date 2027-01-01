import { describe, expect, it } from "vitest";
import {
  computeCompositeScore,
  computeEnvironmentScore,
  computeHealthScore,
} from "@/lib/health-score";

describe("scores without CDC PLACES data", () => {
  it("reports health as unavailable, not 0", () => {
    expect(computeHealthScore({})).toEqual({ available: false });
  });

  it("reports health as unavailable when no scored measure is present", () => {
    expect(computeHealthScore({ "Binge Drinking": 20 })).toEqual({
      available: false,
    });
  });

  it("reports environment as unavailable, not a default", () => {
    expect(computeEnvironmentScore({})).toBeNull();
  });

  it("reports composite as unavailable when any input is unavailable", () => {
    expect(computeCompositeScore(null, 60, 50)).toBeNull();
    expect(computeCompositeScore(60, null, 50)).toBeNull();
    expect(computeCompositeScore(60, 60, null)).toBeNull();
  });

  it("still scores real inputs", () => {
    const health = computeHealthScore({ Diabetes: 11.9 });
    expect(health).toMatchObject({ available: true, score: 50 });
    expect(computeEnvironmentScore({ "Current Asthma": 11.5 })).toBe(50);
    expect(computeCompositeScore(40, 60, 50)).toBe(49);
  });
});
