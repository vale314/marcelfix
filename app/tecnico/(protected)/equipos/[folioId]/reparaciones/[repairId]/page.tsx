import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";

import { WorkshopRepairDetailView } from "@/features/technician/equipment/components/workshop-repair-detail";
import { getWorkshopRepairDetail } from "@/features/technician/equipment/queries/get-workshop-repair-detail";

export const metadata: Metadata = { title: "Detalle de reparación del taller" };

export default async function WorkshopRepairPage({ params }: { params: Promise<{ folioId: string; repairId: string }> }) {
  const { folioId, repairId } = await params;
  const result = await getWorkshopRepairDetail(folioId, repairId);
  if (!result) redirect("/tecnico/login");
  if (result.status === "not_found") notFound();
  if (result.status === "error") return (
    <main className="px-4 py-6 lg:px-8 lg:py-8"><div className="mx-auto max-w-7xl space-y-4"><h1 className="text-2xl font-bold text-slate-950">Detalle de reparación</h1><p role="alert" className="rounded-xl border border-red-200 bg-red-50 p-5 text-sm text-red-700">{result.message}</p><Link href="/tecnico/equipos" className="text-sm font-semibold text-primary hover:underline">Volver a equipos</Link></div></main>
  );
  return (
    <main className="px-4 py-6 lg:px-8 lg:py-8"><div className="mx-auto max-w-7xl"><WorkshopRepairDetailView key={result.data.repair.id} data={result.data} /></div></main>
  );
}
