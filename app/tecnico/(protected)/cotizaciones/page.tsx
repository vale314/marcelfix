import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { getWorkshopSession } from "@/features/technician/auth/queries/get-workshop-session";
import { WorkshopQuotationRequests } from "@/features/technician/quotations/components/workshop-quotation-requests";

export const metadata: Metadata = {
  title: "Cotizaciones del taller",
};

export default async function WorkshopQuotationsPage() {
  const session = await getWorkshopSession();

  if (!session) {
    redirect("/tecnico/login");
  }

  return (
    <main className="px-4 py-6 lg:px-8 lg:py-8">
      <div className="mx-auto max-w-6xl">
        <WorkshopQuotationRequests />
      </div>
    </main>
  );
}
