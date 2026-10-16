import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { AuditsFilters } from "@/features/admin/audits/components/audits-filters";
import { EmployeeAuditsTable } from "@/features/admin/audits/components/employee-audits-table";
import type { AuditsSearchParams } from "@/features/admin/audits/lib/resolve-audits-filters";
import { EmployeeAuditsRefresh } from "@/features/employee/audits/components/employee-audits-refresh";
import { getBranchEmployeeAudits } from "@/features/employee/audits/queries/get-branch-employee-audits";

export const metadata: Metadata = { title: "Auditoría de sucursal" };
export const dynamic = "force-dynamic";

type Props = { searchParams: Promise<AuditsSearchParams> };

export default async function EmployeeAuditsPage({ searchParams }: Props) {
  const data = await getBranchEmployeeAudits(await searchParams);
  if (!data) redirect("/empleado/login");

  return (
    <main className="px-4 py-6 lg:px-8 lg:py-8">
      <div className="mx-auto max-w-7xl space-y-7">
        <header className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <h1 className="text-3xl font-bold tracking-tight text-slate-950">
              Auditoría
            </h1>
            <p className="mt-2 text-sm text-slate-500">
              Consulta el historial de acciones registradas por empleados en tu
              sucursal.
            </p>
            <p className="mt-2 text-xs font-medium text-slate-400">
              Los registros de auditoría son inmutables y no pueden modificarse.
            </p>
          </div>
          <EmployeeAuditsRefresh />
        </header>

        {data.status === "error" ? (
          <p
            role="alert"
            className="rounded-xl border border-red-200 bg-red-50 p-5 text-sm text-red-700"
          >
            {data.message}
          </p>
        ) : (
          <section className="space-y-5">
            <div>
              <h2 className="text-xl font-semibold text-slate-950">
                Auditorías de empleados
              </h2>
              <p className="mt-1 text-sm text-slate-500">
                Historial de acciones en {data.branchName}, a nivel de folio y
                subfolio.
              </p>
            </div>

            <AuditsFilters
              filters={data.filters}
              actorOptions={data.actorOptions}
              basePath="/empleado/auditoria"
            />

            <EmployeeAuditsTable
              result={data.result}
              filters={data.filters}
              basePath="/empleado/auditoria"
            />
          </section>
        )}
      </div>
    </main>
  );
}
