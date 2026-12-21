import { GainHistory } from "@/features/admin/ganancias/history";
import type { ReactNode } from "react";

import { AuditsFilters } from "@/features/admin/audits/components/audits-filters";
import { AuditsTabs } from "@/features/admin/audits/components/audits-tabs";
import { EmployeeAuditsTable } from "@/features/admin/audits/components/employee-audits-table";
import { TechnicianAuditsTable } from "@/features/admin/audits/components/technician-audits-table";
import {
  resolveAuditsFilters,
  type AuditsSearchParams,
} from "@/features/admin/audits/lib/resolve-audits-filters";
import {
  getAuditActorOptions,
  type AuditActorOption,
} from "@/features/admin/audits/queries/get-audit-actor-options";
import { getEmployeeAudits } from "@/features/admin/audits/queries/get-employee-audits";
import { getTechnicianAudits } from "@/features/admin/audits/queries/get-technician-audits";

type AuditsPageProps = {
  searchParams: Promise<AuditsSearchParams>;
};

export default async function AuditsPage({ searchParams }: AuditsPageProps) {
  const resolvedSearchParams = await searchParams;
  if (resolvedSearchParams.tipo === "ganancias") return <GainHistory params={resolvedSearchParams} />;
  const filters = resolveAuditsFilters(resolvedSearchParams);

  const actorOptionsPromise = getAuditActorOptions();

  let actorOptions: AuditActorOption[];
  let table: ReactNode;

  if (filters.tab === "empleados") {
    const [allActorOptions, result] = await Promise.all([
      actorOptionsPromise,
      getEmployeeAudits(filters),
    ]);

    actorOptions = allActorOptions.employees;
    table = <EmployeeAuditsTable result={result} filters={filters} />;
  } else {
    const [allActorOptions, result] = await Promise.all([
      actorOptionsPromise,
      getTechnicianAudits(filters),
    ]);

    actorOptions = allActorOptions.technicians;
    table = <TechnicianAuditsTable result={result} filters={filters} />;
  }

  const isEmployeesTab = filters.tab === "empleados";

  return (
    <main className="min-h-[calc(100vh-4rem)] bg-slate-50 px-6 py-8 xl:px-8">
      <div className="mx-auto max-w-[1200px]">
        <header>
          <h1 className="text-3xl font-bold tracking-tight text-slate-950">
            Auditorías
          </h1>

          <p className="mt-2 text-sm text-slate-500">
            Consulta el historial de acciones registradas por empleados y
            técnicos dentro del sistema.
          </p>

          <p className="mt-2 text-xs font-medium text-slate-400">
            Los registros de auditoría son inmutables y no pueden modificarse.
          </p>

          <div className="mt-6">
            <AuditsTabs filters={filters} />
          </div>
        </header>

        <section className="mt-7 space-y-5">
          <div>
            <h2 className="text-xl font-semibold text-slate-950">
              {isEmployeesTab
                ? "Auditorías de empleados"
                : "Auditorías de técnicos"}
            </h2>

            <p className="mt-1 text-sm text-slate-500">
              {isEmployeesTab
                ? "Historial de acciones realizadas por empleados dentro de las sucursales, a nivel de folio y subfolio."
                : "Historial de acciones realizadas por técnicos dentro del flujo del taller, a nivel de folio y subfolio."}
            </p>
          </div>

          <AuditsFilters filters={filters} actorOptions={actorOptions} />

          {table}
        </section>
      </div>
    </main>
  );
}
