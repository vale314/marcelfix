import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";

import { WorkshopFolioSummaryView } from "@/features/technician/equipment/components/workshop-folio-summary";
import { getWorkshopFolioPhysicalCondition } from "@/features/technician/equipment/queries/get-workshop-folio-physical-condition";
import type { WorkshopUpcomingFolioTab } from "@/features/technician/upcoming/lib/upcoming-equipment";
import { getWorkshopUpcomingFolioSummary } from "@/features/technician/upcoming/queries/get-workshop-upcoming-folio-summary";

export const metadata: Metadata = { title: "Equipo en tránsito al taller" };

type WorkshopUpcomingFolioPageProps = {
  params: Promise<{ folioId: string }>;
  searchParams: Promise<{ tab?: string | string[] }>;
};

export default async function WorkshopUpcomingFolioPage({ params, searchParams }: WorkshopUpcomingFolioPageProps) {
  const { folioId } = await params;
  const filters = await searchParams;
  const requestedTab = Array.isArray(filters.tab) ? filters.tab[0] : filters.tab;
  if (requestedTab === "seguridad") notFound();
  const activeTab: WorkshopUpcomingFolioTab = requestedTab === "equipo" || requestedTab === "estado-fisico"
    ? requestedTab : "resumen";

  const [result, physicalResult] = await Promise.all([
    getWorkshopUpcomingFolioSummary(folioId, activeTab === "equipo"),
    activeTab === "estado-fisico"
      ? getWorkshopFolioPhysicalCondition(folioId, "upcoming")
      : Promise.resolve(undefined),
  ]);

  if (!result || physicalResult === null) redirect("/tecnico/login");
  if (result.status === "not_found" || physicalResult?.status === "not_found") notFound();
  const error = result.status === "error" ? result.message
    : physicalResult?.status === "error" ? physicalResult.message : null;
  if (error || result.status !== "success") return (
    <main className="px-4 py-6 lg:px-8 lg:py-8">
      <div className="mx-auto max-w-7xl space-y-4">
        <h1 className="text-2xl font-bold text-slate-950">Equipo en tránsito</h1>
        <p role="alert" className="rounded-xl border border-red-200 bg-red-50 p-5 text-sm text-red-700">{error}</p>
        <Link href="/tecnico/proximos" className="text-sm font-semibold text-primary hover:underline">Volver a próximos equipos</Link>
      </div>
    </main>
  );

  return (
    <main className="px-4 py-6 lg:px-8 lg:py-8">
      <div className="mx-auto max-w-7xl">
        <WorkshopFolioSummaryView
          data={result.data}
          activeTab={activeTab}
          preview={{ sentAt: result.data.sentAt, problemDescription: result.data.problemDescription }}
          physicalCondition={physicalResult?.status === "success" ? physicalResult.data : null}
        />
      </div>
    </main>
  );
}
