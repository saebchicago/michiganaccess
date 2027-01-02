import { useQuery } from "@tanstack/react-query";

export interface DrugRecall {
  recallNumber: string;
  reason: string;
  status: string;
  classification: string;
  productDescription: string;
  recallingFirm: string;
  reportDate: string;
  city: string;
  state: string;
}

export function useDrugRecalls() {
  return useQuery<DrugRecall[]>({
    queryKey: ["fda-drug-recalls"],
    // Failures throw: an empty list must only ever mean openFDA answered with none.
    queryFn: async () => {
      const url =
        'https://api.fda.gov/drug/enforcement.json?search=status:"Ongoing"+AND+classification:"Class+I"&limit=10&sort=report_date:desc';
      const res = await fetch(url, { signal: AbortSignal.timeout(10_000) });
      if (!res.ok) throw new Error(`openFDA request failed: ${res.status}`);
      const data = await res.json();
      if (!Array.isArray(data?.results))
        throw new Error("openFDA response had no recall list");
      return data.results.map((r: any) => ({
        recallNumber: r.recall_number || "",
        reason: r.reason_for_recall || "",
        status: r.status || "",
        classification: r.classification || "",
        productDescription: (r.product_description || "").substring(0, 200),
        recallingFirm: r.recalling_firm || "",
        reportDate: r.report_date || "",
        city: r.city || "",
        state: r.state || "",
      }));
    },
    staleTime: 6 * 60 * 60 * 1000,
    retry: 1,
  });
}
