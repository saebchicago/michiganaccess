import { useQuery } from "@tanstack/react-query";
import { fetchRecalls } from "@/components/alerts/recalls";

const FEED_URL =
  'https://api.fda.gov/drug/enforcement.json?search=status:"Ongoing"+AND+classification:"Class+I"&limit=10&sort=report_date:desc';

export function useDrugRecalls() {
  return useQuery({
    queryKey: ["fda-drug-recalls"],
    queryFn: () => fetchRecalls(FEED_URL),
    staleTime: 6 * 60 * 60 * 1000,
    retry: 1,
  });
}
