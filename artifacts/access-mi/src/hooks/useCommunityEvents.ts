import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import {
  sanitizeOrFilterValue,
  isUsableSearchValue,
} from "@/utils/postgrestFilter";

export interface CommunityEvent {
  id: string;
  title: string;
  description: string | null;
  event_type: string;
  event_date: string;
  start_time: string | null;
  end_time: string | null;
  location_name: string;
  address: string | null;
  city: string;
  county: string;
  state: string;
  zip: string | null;
  organizer: string | null;
  // contact_phone / contact_email are deliberately absent: not readable by anon.
  website: string | null;
  is_free: boolean | null;
  registration_required: boolean | null;
  registration_url: string | null;
  tags: string[] | null;
  is_active: boolean | null;
}

export const EVENT_TYPES = [
  { value: "health_fair", label: "Health Fair" },
  { value: "screening", label: "Screening" },
  { value: "support_group", label: "Support Group" },
  { value: "workshop", label: "Workshop" },
] as const;

export function useCommunityEvents(filters?: {
  eventType?: string;
  county?: string;
  search?: string;
}, countyFilter?: string | null) {
  return useQuery({
    queryKey: ["community_events", filters, countyFilter],
    queryFn: async () => {
      let query = (supabase as any)
        .from("community_events_public")
        .select("id, title, description, event_type, event_date, start_time, end_time, location_name, address, city, county, state, zip, organizer, is_free, registration_required, registration_url, website, tags, is_active, created_at, updated_at")
        .eq("is_active", true)
        .gte("event_date", new Date().toISOString().split("T")[0]);

      if (filters?.eventType) {
        query = query.eq("event_type", filters.eventType);
      }
      const effectiveCounty = filters?.county || countyFilter;
      if (effectiveCounty) {
        query = query.eq("county", effectiveCounty);
      }
      // Sanitized: raw input in a PostgREST .or() string can inject extra
      // filter clauses (see utils/postgrestFilter).
      const safeSearch = filters?.search
        ? sanitizeOrFilterValue(filters.search)
        : "";
      if (isUsableSearchValue(safeSearch)) {
        query = query.or(
          `title.ilike.%${safeSearch}%,description.ilike.%${safeSearch}%,location_name.ilike.%${safeSearch}%`
        );
      }

      const { data, error } = await query
        .order("event_date", { ascending: true })
        .abortSignal(AbortSignal.timeout(10_000));
      if (error) throw error;
      return data as CommunityEvent[];
    },
    retry: 1,
    staleTime: 10 * 60 * 1000, // 10 min - events are more dynamic
  });
}
