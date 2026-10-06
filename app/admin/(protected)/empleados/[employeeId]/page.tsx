import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";

import { EmployeeActivityFilters } from "@/features/admin/employees/components/employee-activity-filters";
import { EmployeeActivitySummary } from "@/features/admin/employees/components/employee-activity-summary";
import { EmployeeAuditHistory } from "@/features/admin/employees/components/employee-audit-history";
import { EmployeeInformationCard } from "@/features/admin/employees/components/employee-information-card";
import { resolveEmployeeDetailFilters } from "@/features/admin/employees/lib/resolve-employee-detail-filters";
import { getEmployeeAudit } from "@/features/admin/employees/queries/get-employee-audit";
import { getEmployeeOverview } from "@/features/admin/employees/queries/get-employee-overview";
import { EditEmployeeModal } from "@/features/admin/employees/components/edit-employee-modal";
import { ChangeEmployeeNipModal } from "@/features/admin/employees/components/change-employee-nip-modal";

type EmployeeDetailPageProps = {
  params: Promise<{
    employeeId: string;
  }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export default async function EmployeeDetailPage({
  params,
  searchParams,
}: EmployeeDetailPageProps) {
  const [{ employeeId }, resolvedSearchParams] = await Promise.all([
    params,
    searchParams,
  ]);

  const filters = resolveEmployeeDetailFilters(resolvedSearchParams);

  const employee = await getEmployeeOverview(employeeId, filters);

  if (!employee) {
    notFound();
  }

  const audit = await getEmployeeAudit(employeeId, filters);

  return (
    <main className="min-h-[calc(100vh-4rem)] bg-slate-50 px-6 py-8 xl:px-8">
      <div className="mx-auto max-w-[1200px] space-y-6">
        <header>
          <Link
            href="/admin/empleados"
            className="inline-flex items-center gap-2 text-sm font-semibold text-slate-500 transition hover:text-[var(--primary)]"
          >
            <ArrowLeft aria-hidden="true" className="size-4" />
            Volver a empleados
          </Link>

          <div className="mt-5 flex flex-col gap-5 sm:flex-row sm:items-start sm:justify-between">
            <div>
              <div className="flex flex-wrap items-center gap-3">
                <h1 className="text-3xl font-bold tracking-tight text-slate-950">
                  {employee.name}
                </h1>

                <span
                  className={`rounded-full px-3 py-1 text-xs font-semibold ${
                    employee.isActive
                      ? "bg-emerald-50 text-emerald-700"
                      : "bg-slate-200 text-slate-600"
                  }`}
                >
                  {employee.isActive ? "Activo" : "Inactivo"}
                </span>
              </div>

              <p className="mt-2 text-sm text-slate-500">
                Consulta la información y actividad registrada de este empleado.
              </p>
            </div>

            <div className="flex shrink-0 items-center gap-2">
              <EditEmployeeModal
                employeeId={employee.id}
                employeeName={employee.name}
                employeeIsActive={employee.isActive}
              />
            </div>
          </div>
        </header>

        <EmployeeInformationCard
          employee={employee}
          changeNipControl={<ChangeEmployeeNipModal employeeId={employee.id} />}
        />

        <EmployeeActivityFilters employeeId={employee.id} filters={filters} />

        <EmployeeActivitySummary metrics={employee.metrics} />

        <EmployeeAuditHistory
          employeeId={employee.id}
          audit={audit}
          filters={filters}
        />
      </div>
    </main>
  );
}
