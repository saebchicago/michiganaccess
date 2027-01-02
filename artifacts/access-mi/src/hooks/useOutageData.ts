import { useQuery } from "@tanstack/react-query";

export interface OutageZone {
  county: string;
  lat: number;
  lng: number;
  utility: "DTE" | "Consumers";
  customersAffected: number;
  customersServed: number;
  cause: string;
  estimatedRestore: string;
  severity: "none" | "low" | "moderate" | "high" | "critical";
}

interface OutageResponse {
  zones: OutageZone[];
  meta: {
    source: "live" | "demo" | "aggregated" | "unavailable";
    timestamp: string;
    totalAffected: number;
    activeOutageCount: number;
    refreshInterval: number;
  };
}

export function useOutageData(enabled = true) {
  return useQuery({
    queryKey: ["outage-data"],
    queryFn: async (): Promise<OutageResponse | null> => {
      const res = await fetch("/.netlify/functions/outage-proxy", {
        signal: AbortSignal.timeout(10_000),
      });
      if (!res.ok) throw new Error(`outage-proxy ${res.status}`);
      const response = (await res.json()) as OutageResponse | null;
      return response?.meta?.source === "live" &&
        Array.isArray(response.zones)
        ? response
        : null;
    },
    enabled,
    retry: false,
    refetchInterval: 15 * 60 * 1000, // 15 minutes
    staleTime: 10 * 60 * 1000,
  });
}
