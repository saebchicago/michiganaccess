import { useQuery } from "@tanstack/react-query";
import { fetchRecalls } from "@/components/alerts/recalls";

const API = "https://api.fda.gov/drug/enforcement.json?search=";
const FEED_URL = `${API}status:"Ongoing"+AND+classification:"Class+I"&limit=10&sort=report_date:desc`;
const EMPTY_CHECKS = [`${API}classification:"Class+I"&count=status.exact`];

export function useDrugRecalls() {
  return useQuery({
    queryKey: ["fda-drug-recalls"],
    queryFn: () => fetchRecalls(FEED_URL, EMPTY_CHECKS),
    staleTime: 6 * 60 * 60 * 1000,
    retry: 1,
  });
}
