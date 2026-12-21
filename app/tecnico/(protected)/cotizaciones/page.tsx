import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { getWorkshopSession } from "@/features/technician/auth/queries/get-workshop-session";
import { WorkshopQuotationRequests } from "@/features/technician/quotations/components/workshop-quotation-requests";

import { WorkshopAiQuotationRequests } from "@/features/technician/quotations/components/workshop-ai-quotation-requests";
import { getWorkshopAiQuotations } from "@/features/technician/quotations/queries/get-workshop-ai-quotations";
import { aiQuotationPageSize } from "@/features/technician/quotations/lib/pending-ai-quotations";

export const metadata: Metadata = {
  title: "Cotizaciones del taller",
};

export default async function WorkshopQuotationsPage({ searchParams }: { searchParams: Promise<{ iaPage?: string | string[] }> }) {
  const session = await getWorkshopSession();

  if (!session) {
    redirect("/tecnico/login");
  }

  const filters = await searchParams;
  const requestedPage = Array.isArray(filters.iaPage) ? filters.iaPage[0] : filters.iaPage;
  const parsedPage = Number(requestedPage ?? 1);
  const page = Number.isSafeInteger(parsedPage) && parsedPage >= 1 && parsedPage <= 50_001 ? parsedPage : 1;
  const result = await getWorkshopAiQuotations(page);
  if (!result) redirect("/tecnico/login");
  if (result.status === "success") {
    const lastPage = Math.max(1, Math.ceil(result.data.total / aiQuotationPageSize));
    if (page > lastPage) redirect(`/tecnico/cotizaciones?iaPage=${lastPage}`);
  }

  return (
    <main className="px-4 py-6 lg:px-8 lg:py-8">
      <div className="mx-auto max-w-6xl">
        <WorkshopQuotationRequests />
        <WorkshopAiQuotationRequests data={result.status === "success" ? result.data : null} page={page} errorMessage={result.status === "error" ? result.message : undefined} />
      </div>
    </main>
  );
}
