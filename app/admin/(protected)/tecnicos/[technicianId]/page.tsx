import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";

import { ChangeTechnicianNipModal } from "@/features/admin/technicians/components/change-technician-nip-modal";
import { EditTechnicianModal } from "@/features/admin/technicians/components/edit-technician-modal";
import { TechnicianActivityFilters } from "@/features/admin/technicians/components/technician-activity-filters";
import { TechnicianActivitySummary } from "@/features/admin/technicians/components/technician-activity-summary";
import { TechnicianAuditHistory } from "@/features/admin/technicians/components/technician-audit-history";
import { TechnicianInformationCard } from "@/features/admin/technicians/components/technician-information-card";
import {
  resolveTechnicianDetailFilters,
  type TechnicianDetailSearchParams,
} from "@/features/admin/technicians/lib/resolve-technician-detail-filters";
import { getTechnicianAudit } from "@/features/admin/technicians/queries/get-technician-audit";
import { getTechnicianOverview } from "@/features/admin/technicians/queries/get-technician-overview";

type TechnicianDetailPageProps = {
  params: Promise<{
    technicianId: string;
  }>;
  searchParams: Promise<TechnicianDetailSearchParams>;
};

export default async function TechnicianDetailPage({
  params,
  searchParams,
}: TechnicianDetailPageProps) {
  const [{ technicianId }, resolvedSearchParams] = await Promise.all([
    params,
    searchParams,
  ]);

  const filters = resolveTechnicianDetailFilters(resolvedSearchParams);

  const technician = await getTechnicianOverview(technicianId, filters);

  if (!technician) {
    notFound();
  }

  const audit = await getTechnicianAudit(technicianId, filters);

  return (
    <main className="min-h-[calc(100vh-4rem)] bg-slate-50 px-6 py-8 xl:px-8">
      <div className="mx-auto max-w-[1200px] space-y-6">
        <header>
          <Link
            href="/admin/tecnicos"
            className="inline-flex items-center gap-2 text-sm font-semibold text-slate-500 transition hover:text-[var(--primary)]"
          >
            <ArrowLeft aria-hidden="true" className="size-4" />
            Volver a técnicos
          </Link>

          <div className="mt-5 flex flex-col gap-5 sm:flex-row sm:items-start sm:justify-between">
            <div>
              <div className="flex flex-wrap items-center gap-3">
                <h1 className="text-3xl font-bold tracking-tight text-slate-950">
                  {technician.name}
                </h1>

                <span
                  className={`rounded-full px-3 py-1 text-xs font-semibold ${
                    technician.isActive
                      ? "bg-emerald-50 text-emerald-700"
                      : "bg-slate-200 text-slate-600"
                  }`}
                >
                  {technician.isActive ? "Activo" : "Inactivo"}
                </span>
              </div>

              <p className="mt-2 text-sm text-slate-500">
                Consulta la información y actividad registrada de este técnico.
              </p>
            </div>

            <div className="flex shrink-0 items-center gap-2">
              <EditTechnicianModal
                technicianId={technician.id}
                technicianName={technician.name}
                technicianIsActive={technician.isActive}
              />
            </div>
          </div>
        </header>

        <TechnicianInformationCard
          technician={technician}
          changeNipControl={
            <ChangeTechnicianNipModal technicianId={technician.id} />
          }
        />

        <TechnicianActivityFilters
          technicianId={technician.id}
          filters={filters}
        />

        <TechnicianActivitySummary metrics={technician.metrics} />

        <TechnicianAuditHistory
          technicianId={technician.id}
          audit={audit}
          filters={filters}
        />
      </div>
    </main>
  );
}
