import { ClipboardList } from "lucide-react";
import type { ReactNode } from "react";

import { AuditsPagination } from "@/features/admin/audits/components/audits-pagination";
import type { ResolvedAuditsFilters } from "@/features/admin/audits/lib/resolve-audits-filters";
import type { EmployeeAuditsResult } from "@/features/admin/audits/queries/get-employee-audits";
import type { EmployeeAuditModule } from "@/features/admin/employees/lib/employee-audit-catalog";

type EmployeeAuditsTableProps = {
  result: EmployeeAuditsResult;
  filters: ResolvedAuditsFilters;
  basePath?: "/admin/auditorias" | "/empleado/auditoria";
};

const dateTimeFormatter = new Intl.DateTimeFormat("es-MX", {
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
  hour: "numeric",
  minute: "2-digit",
  hour12: true,
  timeZone: "America/Mexico_City",
});

export function EmployeeAuditsTable({
  result,
  filters,
  basePath = "/admin/auditorias",
}: EmployeeAuditsTableProps) {
  return (
    <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
      <div className="overflow-x-auto">
        <table className="w-full min-w-[1180px] text-left">
          <thead className="bg-slate-50">
            <tr className="border-b border-slate-200">
              <TableHeading>Fecha y hora</TableHeading>
              <TableHeading>Empleado</TableHeading>
              <TableHeading>Acción</TableHeading>
              <TableHeading>Categoría</TableHeading>
              <TableHeading>Folio / Subfolio</TableHeading>
              <TableHeading>Detalle</TableHeading>
            </tr>
          </thead>

          <tbody className="divide-y divide-slate-100">
            {result.items.map((audit) => (
              <tr key={audit.id} className="transition hover:bg-slate-50">
                <TableCell>
                  <span className="whitespace-nowrap text-slate-600">
                    {formatDateTime(audit.createdAt)}
                  </span>
                </TableCell>

                <TableCell>
                  <span className="font-semibold text-slate-950">
                    {audit.employeeName}
                  </span>
                </TableCell>

                <TableCell>
                  <span className="text-slate-700">{audit.action}</span>
                </TableCell>

                <TableCell>
                  <ModuleBadge module={audit.module} />
                </TableCell>

                <TableCell>
                  <div className="whitespace-nowrap">
                    <p className="font-semibold text-slate-800">
                      {audit.folio}
                    </p>

                    <p className="mt-1 text-xs text-slate-500">
                      {audit.subfolio}
                    </p>
                  </div>
                </TableCell>

                <TableCell>
                  <p className="max-w-md leading-6 text-slate-600">
                    {audit.detail}
                  </p>
                </TableCell>
              </tr>
            ))}

            {result.items.length === 0 && (
              <tr>
                <td colSpan={6} className="px-6 py-14 text-center">
                  <ClipboardList
                    aria-hidden="true"
                    className="mx-auto size-9 text-slate-300"
                    strokeWidth={1.5}
                  />

                  <p className="mt-3 font-semibold text-slate-700">
                    No se encontraron auditorías
                  </p>

                  <p className="mt-1 text-sm text-slate-500">
                    No existen acciones de empleados que coincidan con los
                    filtros seleccionados.
                  </p>
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <AuditsPagination
        filters={filters}
        total={result.total}
        page={result.page}
        pageSize={result.pageSize}
        totalPages={result.totalPages}
        basePath={basePath}
      />
    </section>
  );
}

function formatDateTime(value: string) {
  return dateTimeFormatter.format(new Date(value)).replace(",", " ·");
}

function ModuleBadge({ module }: { module: EmployeeAuditModule | null }) {
  const label = module ?? "Otra";

  return (
    <span
      className={`inline-flex whitespace-nowrap rounded-full px-3 py-1 text-xs font-semibold ${getModuleClasses(
        module,
      )}`}
    >
      {label}
    </span>
  );
}

function getModuleClasses(module: EmployeeAuditModule | null) {
  switch (module) {
    case "Recepción":
      return "bg-blue-50 text-blue-700";
    case "Cotizaciones":
      return "bg-amber-50 text-amber-700";
    case "Pagos":
      return "bg-emerald-50 text-emerald-700";
    case "Traslados":
      return "bg-violet-50 text-violet-700";
    case "Entregas":
      return "bg-teal-50 text-teal-700";
    default:
      return "bg-slate-100 text-slate-600";
  }
}

function TableHeading({ children }: { children: ReactNode }) {
  return (
    <th
      scope="col"
      className="px-5 py-3 text-xs font-semibold uppercase tracking-wide text-slate-500"
    >
      {children}
    </th>
  );
}

function TableCell({ children }: { children: ReactNode }) {
  return <td className="px-5 py-4 align-middle text-sm">{children}</td>;
}
