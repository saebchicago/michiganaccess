import { useQuery } from "@tanstack/react-query";

export interface ForecastPeriod {
  name: string;
  temperature: number;
  temperatureUnit: string;
  windSpeed: string;
  windDirection: string;
  shortForecast: string;
  detailedForecast: string;
  isDaytime: boolean;
}

export const MI_CITIES: { name: string; lat: number; lng: number }[] = [
  { name: "Detroit", lat: 42.3314, lng: -83.0458 },
  { name: "Grand Rapids", lat: 42.9634, lng: -85.6681 },
  { name: "Lansing", lat: 42.7325, lng: -84.5555 },
  { name: "Ann Arbor", lat: 42.2808, lng: -83.7430 },
  { name: "Flint", lat: 43.0125, lng: -83.6875 },
  { name: "Traverse City", lat: 44.7631, lng: -85.6206 },
  { name: "Marquette", lat: 46.5436, lng: -87.3954 },
  { name: "Kalamazoo", lat: 42.2917, lng: -85.5872 },
];

export function useForecast(lat: number, lng: number) {
  return useQuery<ForecastPeriod[]>({
    queryKey: ["nws-forecast", lat, lng],
    // Failures throw: there is no stand-in forecast to show.
    queryFn: async () => {
      const init = () => ({
        headers: { "User-Agent": "(accessmi.org, civic-platform)" },
        signal: AbortSignal.timeout(10_000),
      });

      const pointRes = await fetch(`https://api.weather.gov/points/${lat.toFixed(4)},${lng.toFixed(4)}`, init());
      if (!pointRes.ok) throw new Error(`NWS points request failed: ${pointRes.status}`);
      const forecastUrl = (await pointRes.json())?.properties?.forecast;
      if (!forecastUrl) throw new Error("NWS points response had no forecast URL");

      const forecastRes = await fetch(forecastUrl, init());
      if (!forecastRes.ok) throw new Error(`NWS forecast request failed: ${forecastRes.status}`);
      const periods = (await forecastRes.json())?.properties?.periods;
      if (!Array.isArray(periods) || periods.length === 0) throw new Error("NWS forecast had no periods");

      return periods.slice(0, 8).map((p: any) => ({
        name: p.name || "",
        temperature: p.temperature ?? 0,
        temperatureUnit: p.temperatureUnit || "F",
        windSpeed: p.windSpeed || "",
        windDirection: p.windDirection || "",
        shortForecast: p.shortForecast || "",
        detailedForecast: p.detailedForecast || "",
        isDaytime: p.isDaytime ?? true,
      }));
    },
    staleTime: 60 * 60 * 1000,
    retry: 1,
    enabled: lat !== 0 && lng !== 0,
  });
}
