import { getCensusMOE, getCensusValue, type CensusACSResponse } from "@/hooks/useCensusACS";

/** B15003 cells for a bachelor's degree or higher: bachelor's through doctorate. */
const CELLS = ["B15003_022E", "B15003_023E", "B15003_024E", "B15003_025E"];

/** Adults 25+ with a bachelor's degree or higher, or null if any cell is missing. */
export function bachelorsOrHigher(data: CensusACSResponse | undefined): number | null {
  let total = 0;
  for (const cell of CELLS) {
    const v = getCensusValue(data, "B15003", cell);
    if (v === null) return null;
    total += v;
  }
  return total;
}

/** Margin of error of that sum: root of the summed squared cell margins. */
export function bachelorsOrHigherMoe(data: CensusACSResponse | undefined): number | null {
  let squares = 0;
  for (const cell of CELLS) {
    const moe = getCensusMOE(data, "B15003", cell);
    if (moe === null) return null;
    squares += moe ** 2;
  }
  return Math.round(Math.sqrt(squares));
}
