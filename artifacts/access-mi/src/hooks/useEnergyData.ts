import { useQuery } from "@tanstack/react-query";

export interface EIADataPoint {
  period: string;
  price: number;
}

export interface EnergyData {
  michigan: EIADataPoint[];
  national: EIADataPoint[];
  latestMI: number;
  latestUS: number;
}

// Failures and incomplete answers throw: this card shows EIA's numbers or none.
async function fetchEnergyData(): Promise<EnergyData> {
  const res = await fetch("/.netlify/functions/eia-retail-prices", {
    signal: AbortSignal.timeout(10_000),
  });
  if (!res.ok) throw new Error(`eia-retail-prices ${res.status}`);
  const { mi: miJson, us: usJson } = await res.json();

  const parse = (raw: any[]): EIADataPoint[] =>
    (raw || [])
      .map((d: any) => ({
        period: d.period as string,
        price: Number.parseFloat(d.price),
      }))
      // A non-numeric price is dropped, never coerced to 0.
      .filter((d) => Number.isFinite(d.price) && d.price > 0)
      .reverse();

  // Compare only months that both series report.
  const byPeriod = new Map(
    parse(usJson?.response?.data).map((d) => [d.period, d]),
  );
  const michigan = parse(miJson?.response?.data).filter((d) =>
    byPeriod.has(d.period),
  );
  if (michigan.length === 0) throw new Error("EIA answer had no prices");
  const national = michigan.map((d) => byPeriod.get(d.period)!);

  return {
    michigan,
    national,
    latestMI: michigan[michigan.length - 1].price,
    latestUS: national[national.length - 1].price,
  };
}

export function useEnergyData() {
  return useQuery<EnergyData>({
    queryKey: ["eia-energy-prices"],
    queryFn: fetchEnergyData,
    staleTime: 6 * 60 * 60 * 1000,
    retry: 1,
  });
}
