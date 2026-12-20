import { describe, it, expect } from "vitest";
import raw from "@/data/mdhhs-county-offices.generated.json";
// @ts-expect-error untyped build script
import { selectOffices, removedOffices } from "../../../scripts/refresh-mdhhs-county-offices.mjs";

type Office = { name: string; address: string; phone: string; sourceUrl: string };
const published = (raw as { counties: Record<string, Office[]> }).counties;
const entries: Office[] = Object.values(published).flat();
const counties = Object.keys(published);

describe("MDHHS office refresh fails closed", () => {
  it("accepts the published dataset as a complete read", () => {
    const { offices, missing } = selectOffices(entries, counties);
    expect(missing).toEqual([]);
    expect(removedOffices(published, offices)).toEqual([]);
  });

  it("rejects a district county when one district did not load", () => {
    const withoutWarren = entries.filter((e) => !/Macomb - Warren District/.test(e.name));
    const { missing } = selectOffices(withoutWarren, counties);
    expect(missing).toContain("Macomb");
  });

  it("flags a published Wayne office missing from the new read", () => {
    const dropped = published.Wayne[0];
    const { offices } = selectOffices(
      entries.filter((e) => e.sourceUrl !== dropped.sourceUrl),
      counties,
    );
    expect(removedOffices(published, offices)).toEqual([`Wayne: ${dropped.name}`]);
  });
});
