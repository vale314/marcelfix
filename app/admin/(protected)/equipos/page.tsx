import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { AdminEquipmentFiltersView } from "@/features/admin/equipment/components/admin-equipment-filters";
import { AdminEquipmentList } from "@/features/admin/equipment/components/admin-equipment-list";
import { getAdminEquipmentHref, resolveAdminEquipmentFilters, type AdminEquipmentSearchParams } from "@/features/admin/equipment/lib/equipment-list";
import { getAdminEquipment } from "@/features/admin/equipment/queries/get-admin-equipment";

export const metadata: Metadata = { title: "Equipos / Reparaciones" };

export default async function AdminEquipmentPage({ searchParams }: { searchParams: Promise<AdminEquipmentSearchParams> }) {
  const filters = resolveAdminEquipmentFilters(await searchParams);
  const result = await getAdminEquipment(filters);
  if (!result) redirect("/admin/login");
  if (result.status === "success" && result.filters.page !== filters.page) redirect(getAdminEquipmentHref(result.filters));
  return (
    <main className="px-4 py-6 lg:px-8 lg:py-8">
      <div className="mx-auto max-w-7xl space-y-6">
        <header><h1 className="text-3xl font-bold tracking-tight text-slate-950">Equipos / Reparaciones</h1><p className="mt-2 text-sm text-slate-500">Consulta los equipos de todas las sucursales y el estado de sus reparaciones.</p></header>
        <AdminEquipmentFiltersView key={getAdminEquipmentHref(result.filters)} filters={result.filters} branches={result.branches} />
        {result.status === "error" ? <p role="alert" className="rounded-xl border border-red-200 bg-red-50 p-5 text-sm text-red-700">{result.message}</p> : <AdminEquipmentList data={result} />}
      </div>
    </main>
  );
}
