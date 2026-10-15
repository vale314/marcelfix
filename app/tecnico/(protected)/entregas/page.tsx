import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { WorkshopDeliveriesList } from "@/features/technician/deliveries/components/workshop-deliveries-list";
import { getWorkshopDeliveries } from "@/features/technician/deliveries/queries/get-workshop-deliveries";

export const metadata: Metadata = { title: "Entregas a sucursal" };

type WorkshopDeliveriesPageProps = {
  searchParams: Promise<{ q?: string | string[]; sort?: string | string[]; page?: string | string[] }>;
};

export default async function WorkshopDeliveriesPage({ searchParams }: WorkshopDeliveriesPageProps) {
  const params = await searchParams;
  const result = await getWorkshopDeliveries({ search: params.q, sort: params.sort, page: params.page });
  if (!result) redirect("/tecnico/login");
  return (
    <main className="px-4 py-6 lg:px-8 lg:py-8">
      <div className="mx-auto max-w-7xl space-y-6">
        <header>
          <h1 className="text-2xl font-bold tracking-tight text-slate-950">Entregas</h1>
          <p className="mt-2 text-sm leading-6 text-slate-500">
            Selecciona los equipos finalizados que entregarás al responsable del traslado para regresar a su sucursal de origen.
          </p>
        </header>
        <WorkshopDeliveriesList result={result} />
      </div>
    </main>
  );
}
