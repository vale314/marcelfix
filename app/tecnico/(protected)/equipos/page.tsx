import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { WorkshopEquipmentList } from "@/features/technician/equipment/components/workshop-equipment-list";
import { getWorkshopEquipment } from "@/features/technician/equipment/queries/get-workshop-equipment";

export const metadata: Metadata = {
  title: "Equipos del taller",
};

type WorkshopEquipmentPageProps = {
  searchParams: Promise<{
    q?: string | string[];
    sort?: string | string[];
    page?: string | string[];
    state?: string | string[];
    repair?: string | string[];
  }>;
};

export default async function WorkshopEquipmentPage({
  searchParams,
}: WorkshopEquipmentPageProps) {
  const params = await searchParams;

  const result = await getWorkshopEquipment({
    search: params.q,
    sort: params.sort,
    page: params.page,
    state: params.state,
    repairState: params.repair,
  });

  if (!result) {
    redirect("/tecnico/login");
  }

  return (
    <main className="px-4 py-6 lg:px-8 lg:py-8">
      <div className="mx-auto max-w-7xl space-y-6">
        <header>
          <h1 className="text-2xl font-bold tracking-tight text-slate-950">
            Equipos
          </h1>

          <p className="mt-2 text-sm leading-6 text-slate-500">
            Estos son los equipos que se encuentran actualmente en el taller.
          </p>
        </header>

        <WorkshopEquipmentList
          key={JSON.stringify(result.filters)}
          result={result}
        />
      </div>
    </main>
  );
}
