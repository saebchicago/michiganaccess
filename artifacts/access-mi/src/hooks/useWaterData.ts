import { useQuery } from "@tanstack/react-query";

export interface WaterSite {
  siteName: string;
  siteNumber: string;
  latitude: number;
  longitude: number;
  streamflow: number | null;
  gageHeight: number | null;
  waterTemp: number | null;
  dateTime: string;
}

export function useWaterData() {
  return useQuery<WaterSite[]>({
    queryKey: ["usgs-water-mi"],
    // Failures throw: there are no stand-in readings to show.
    queryFn: async () => {
      const url =
        "https://waterservices.usgs.gov/nwis/iv/?format=json&stateCd=MI&parameterCd=00060,00065&siteType=ST&siteStatus=active&period=PT2H";
      const res = await fetch(url, { signal: AbortSignal.timeout(10_000) });
      if (!res.ok) throw new Error(`USGS request failed: ${res.status}`);

      const json = await res.json();
      const timeSeries = json?.value?.timeSeries;
      if (!Array.isArray(timeSeries)) throw new Error("USGS response had no time series");

      const siteMap = new Map<string, Partial<WaterSite>>();

      for (const ts of timeSeries.slice(0, 200)) {
        const siteCode = ts.sourceInfo?.siteCode?.[0]?.value || "";
        const siteName = ts.sourceInfo?.siteName || "";
        const lat = ts.sourceInfo?.geoLocation?.geogLocation?.latitude || 0;
        const lng = ts.sourceInfo?.geoLocation?.geogLocation?.longitude || 0;
        const paramCode = ts.variable?.variableCode?.[0]?.value || "";
        const values = ts.values?.[0]?.value || [];
        const latest = values[values.length - 1];
        const val = latest ? parseFloat(latest.value) : null;

        if (!siteMap.has(siteCode)) {
          siteMap.set(siteCode, {
            siteName,
            siteNumber: siteCode,
            latitude: lat,
            longitude: lng,
            dateTime: latest?.dateTime || new Date().toISOString(),
          });
        }

        const site = siteMap.get(siteCode)!;
        if (paramCode === "00060" && val !== null && val >= 0) site.streamflow = val;
        if (paramCode === "00065" && val !== null && val >= 0) site.gageHeight = val;
        if (paramCode === "00010" && val !== null) site.waterTemp = val;
      }

      const results = Array.from(siteMap.values())
        .filter((s) => s.streamflow !== undefined || s.gageHeight !== undefined)
        .slice(0, 15)
        .map((s) => ({
          siteName: s.siteName || "Unknown",
          siteNumber: s.siteNumber || "",
          latitude: s.latitude || 0,
          longitude: s.longitude || 0,
          streamflow: s.streamflow ?? null,
          gageHeight: s.gageHeight ?? null,
          waterTemp: s.waterTemp ?? null,
          dateTime: s.dateTime || new Date().toISOString(),
        }));

      return results;
    },
    staleTime: 15 * 60 * 1000,
    retry: 1,
  });
}
