import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { getWorkshopIncomingEquipment } from "@/features/technician/receiving/queries/get-workshop-incoming-equipment";
import { WorkshopUpcomingEquipmentList } from "@/features/technician/upcoming/components/workshop-upcoming-equipment-list";

export const metadata: Metadata = { title: "Próximos equipos" };

type WorkshopUpcomingPageProps = {
  searchParams: Promise<{
    q?: string | string[];
    sort?: string | string[];
    page?: string | string[];
  }>;
};

export default async function WorkshopUpcomingPage({ searchParams }: WorkshopUpcomingPageProps) {
  const params = await searchParams;
  const result = await getWorkshopIncomingEquipment({
    search: params.q,
    sort: params.sort,
    page: params.page,
  });
  if (!result) redirect("/tecnico/login");

  return (
    <main className="px-4 py-6 lg:px-8 lg:py-8">
      <div className="mx-auto max-w-7xl space-y-6">
        <header>
          <h1 className="text-2xl font-bold tracking-tight text-slate-950">Próximos equipos</h1>
          <p className="mt-2 text-sm leading-6 text-slate-500">
            Consulta los equipos enviados desde las sucursales que están en tránsito al taller.
          </p>
        </header>
        <WorkshopUpcomingEquipmentList key={JSON.stringify(result.filters)} result={result} />
      </div>
    </main>
  );
}
