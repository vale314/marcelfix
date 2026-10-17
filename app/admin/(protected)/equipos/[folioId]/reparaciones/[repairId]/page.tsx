import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";

import { EmployeeRepairDetailView } from "@/features/employee/repairs/components/employee-repair-detail";
import { getAdminRepairDetail } from "@/features/admin/equipment/queries/get-admin-repair-detail";

export const metadata: Metadata = {
  title: "Detalle de reparación",
};

type AdminRepairPageProps = {
  params: Promise<{
    folioId: string;
    repairId: string;
  }>;
};

export default async function AdminRepairPage({
  params,
}: AdminRepairPageProps) {
  const { folioId, repairId } = await params;
  const result = await getAdminRepairDetail(folioId, repairId);

  if (!result) {
    redirect("/admin/login");
  }

  if (result.status === "not_found") {
    notFound();
  }

  if (result.status === "error") {
    return (
      <main className="px-4 py-6 lg:px-8 lg:py-8">
        <div className="mx-auto max-w-7xl space-y-4">
          <h1 className="text-2xl font-bold text-slate-950">
            Detalle de reparación
          </h1>

          <p
            role="alert"
            className="rounded-xl border border-red-200 bg-red-50 p-5 text-sm text-red-700"
          >
            {result.message}
          </p>

          <Link
            href="/admin/equipos"
            className="inline-flex text-sm font-semibold text-primary hover:underline"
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
        <EmployeeRepairDetailView
          key={result.data.repair.id}
          data={result.data}
          readOnly
          navigation={{ listHref: "/admin/equipos", listLabel: "Equipos / Reparaciones", folioHref: `/admin/equipos/${result.data.folioId}` }}
        />
      </div>
    </main>
  );
}
