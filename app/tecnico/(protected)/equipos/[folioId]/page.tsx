import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";

import {
  WorkshopFolioSummaryView,
  type WorkshopFolioTab,
} from "@/features/technician/equipment/components/workshop-folio-summary";
import { getWorkshopFolioSummary } from "@/features/technician/equipment/queries/get-workshop-folio-summary";

export const metadata: Metadata = {
  title: "Detalle del equipo del taller",
};

type WorkshopFolioPageProps = {
  params: Promise<{ folioId: string }>;
  searchParams: Promise<{ tab?: string | string[] }>;
};

export default async function WorkshopFolioPage({
  params,
  searchParams,
}: WorkshopFolioPageProps) {
  const { folioId } = await params;
  const filters = await searchParams;

  const requestedTab = Array.isArray(filters.tab)
    ? filters.tab[0]
    : filters.tab;

  const activeTab: WorkshopFolioTab =
    requestedTab === "equipo" ? "equipo" : "resumen";

  const result = await getWorkshopFolioSummary(folioId, activeTab === "equipo");

  if (!result) {
    redirect("/tecnico/login");
  }

  if (result.status === "not_found") {
    notFound();
  }

  if (result.status === "error") {
    return (
      <main className="px-4 py-6 lg:px-8 lg:py-8">
        <div className="mx-auto max-w-7xl space-y-4">
          <h1 className="text-2xl font-bold text-slate-950">
            Detalle del equipo
          </h1>

          <p
            role="alert"
            className="rounded-xl border border-red-200 bg-red-50 p-5 text-sm text-red-700"
          >
            {result.message}
          </p>

          <Link
            href="/tecnico/equipos"
            className="inline-flex rounded text-sm font-semibold text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          >
            Volver a equipos
          </Link>
        </div>
      </main>
    );
  }

  return (
    <main className="px-4 py-6 lg:px-8 lg:py-8">
      <div className="mx-auto max-w-7xl">
        <WorkshopFolioSummaryView data={result.data} activeTab={activeTab} />
      </div>
    </main>
  );
}
