import { describe, expect, it } from "vitest";
import {
  DATA_PUBLISHER_COUNT,
  DATA_SOURCE_BREAKDOWN,
  DATA_SOURCE_COUNT,
} from "@/config/platformConstants";
import { ROUTE_META } from "@/config/routeMeta";

// routeMeta types these figures by hand; platformConstants derives them from
// the source registry. This fails when the two disagree.
describe("/data-sources route meta", () => {
  const meta = ROUTE_META.find((r) => r.path === "/data-sources")!;

  it("description states the registry's feed, publisher and sector counts", () => {
    const { federal, state, nonprofit } = DATA_SOURCE_BREAKDOWN;
    expect(meta.description).toContain(
      `${DATA_SOURCE_COUNT} public data feeds (${federal} federal, ${state} state, ${nonprofit} nonprofit) from ${DATA_PUBLISHER_COUNT} publishers`,
    );
  });

  it("heading states the registry's feed count", () => {
    expect(meta.h1).toBe(`${DATA_SOURCE_COUNT} Public Data Sources`);
  });
});
