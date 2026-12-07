import { useQuery } from "@tanstack/react-query";

export type ArcGISLayer =
  | "county-boundaries"
  | "mdot-workzones"
  | "egle-air"
  | "ev-stations"
  | "ddot-routes"
  | "cata-routes";

interface ArcGISResponse {
  data: GeoJSON.FeatureCollection;
  cached: boolean;
  cached_at?: string;
  fetched_at?: string;
}

export function useArcGISData(layer: ArcGISLayer, enabled = true) {
  return useQuery({
    queryKey: ["arcgis", layer],
    queryFn: async (): Promise<ArcGISResponse> => {
      const url = `/.netlify/functions/arcgis-proxy?layer=${encodeURIComponent(layer)}`;
      const response = await fetch(url);

      if (!response.ok) {
        throw new Error(`ArcGIS proxy error: ${response.status}`);
      }

      return response.json();
    },
    enabled,
    staleTime: 60 * 60 * 1000,
    gcTime: 2 * 60 * 60 * 1000,
    retry: 1,
  });
}
