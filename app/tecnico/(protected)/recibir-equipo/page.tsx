import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { WorkshopEquipmentReceiving } from "@/features/technician/receiving/components/workshop-equipment-receiving";
import { getWorkshopIncomingEquipment } from "@/features/technician/receiving/queries/get-workshop-incoming-equipment";

export const metadata: Metadata = { title: "Recibir equipo" };

type WorkshopReceivingPageProps = {
  searchParams: Promise<{
    q?: string | string[];
    sort?: string | string[];
    page?: string | string[];
  }>;
};

export default async function WorkshopReceivingPage({ searchParams }: WorkshopReceivingPageProps) {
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
        <header><h1 className="text-2xl font-bold tracking-tight text-slate-950">Recibir equipo</h1><p className="mt-2 text-sm text-slate-500">Escanea el código QR o busca el equipo que llega desde una sucursal para confirmar su recepción en taller.</p></header>
        <WorkshopEquipmentReceiving result={result} />
      </div>
    </main>
  );
}
