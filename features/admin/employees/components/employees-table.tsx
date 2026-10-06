import { MoreHorizontal } from "lucide-react";
import Link from "next/link";

import type { ResolvedEmployeesFilters } from "@/features/admin/employees/lib/resolve-employees-filters";
import type { EmployeesListResult } from "@/features/admin/employees/queries/get-employees-list";

type EmployeesTableProps = {
  result: EmployeesListResult;
  filters: ResolvedEmployeesFilters;
};

const timeZone = "America/Mexico_City";

function getMexicoDateKey(date: Date) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);

  const year = parts.find((part) => part.type === "year")?.value;
  const month = parts.find((part) => part.type === "month")?.value;
  const day = parts.find((part) => part.type === "day")?.value;

  return `${year}-${month}-${day}`;
}

function formatLastActivity(value: string | null) {
  if (!value) {
    return "Sin actividad";
  }

  const date = new Date(value);
  const today = new Date();
  const yesterday = new Date(today.getTime() - 24 * 60 * 60 * 1_000);

  const activityDateKey = getMexicoDateKey(date);
  const todayKey = getMexicoDateKey(today);
  const yesterdayKey = getMexicoDateKey(yesterday);

  const time = new Intl.DateTimeFormat("es-MX", {
    timeZone,
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(date);

  if (activityDateKey === todayKey) {
    return `Hoy, ${time}`;
  }

  if (activityDateKey === yesterdayKey) {
    return `Ayer, ${time}`;
  }

  return new Intl.DateTimeFormat("es-MX", {
    timeZone,
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(date);
}

function getPageHref(filters: ResolvedEmployeesFilters, page: number) {
  const params = new URLSearchParams();

  if (filters.status !== "todos") {
    params.set("estado", filters.status);
  }

  if (filters.search) {
    params.set("buscar", filters.search);
  }

  if (page > 1) {
    params.set("pagina", String(page));
  }

  const query = params.toString();

  return query ? `/admin/empleados?${query}` : "/admin/empleados";
}

export function EmployeesTable({ result, filters }: EmployeesTableProps) {
  const firstResult =
    result.total === 0 ? 0 : (result.page - 1) * result.pageSize + 1;

  const lastResult = Math.min(result.page * result.pageSize, result.total);

  const canGoPrevious = result.page > 1;
  const canGoNext = result.page < result.totalPages;

  return (
    <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
      <div className="overflow-x-auto">
        <table className="w-full min-w-[900px] border-collapse text-left">
          <thead className="bg-slate-50">
            <tr className="border-b border-slate-200">
              <th className="px-6 py-4 text-xs font-semibold uppercase tracking-wide text-slate-600">
                Empleado
              </th>

              <th className="px-6 py-4 text-xs font-semibold uppercase tracking-wide text-slate-600">
                Estado
              </th>

              <th className="px-6 py-4 text-xs font-semibold uppercase tracking-wide text-slate-600">
                Acciones realizadas
              </th>

              <th className="px-6 py-4 text-xs font-semibold uppercase tracking-wide text-slate-600">
                Folios trabajados
              </th>

              <th className="px-6 py-4 text-xs font-semibold uppercase tracking-wide text-slate-600">
                Última actividad
              </th>

              <th className="px-6 py-4 text-right text-xs font-semibold uppercase tracking-wide text-slate-600">
                Acciones
              </th>
            </tr>
          </thead>

          <tbody className="divide-y divide-slate-200">
            {result.employees.length === 0 ? (
              <tr>
                <td
                  colSpan={6}
                  className="px-6 py-14 text-center text-sm text-slate-500"
                >
                  No se encontraron empleados.
                </td>
              </tr>
            ) : (
              result.employees.map((employee) => (
                <tr key={employee.id} className="transition hover:bg-slate-50">
                  <td className="px-6 py-5">
                    <span className="font-semibold text-slate-900">
                      {employee.name}
                    </span>
                  </td>

                  <td className="px-6 py-5">
                    <span
                      className={`inline-flex rounded-full px-3 py-1 text-xs font-semibold ${
                        employee.isActive
                          ? "bg-emerald-50 text-emerald-700"
                          : "bg-slate-100 text-slate-600"
                      }`}
                    >
                      {employee.isActive ? "Activo" : "Inactivo"}
                    </span>
                  </td>

                  <td className="px-6 py-5 text-sm font-medium text-slate-700">
                    {employee.actionsThisMonth.toLocaleString("es-MX")}
                  </td>

                  <td className="px-6 py-5 text-sm font-medium text-slate-700">
                    {employee.foliosWorkedThisMonth.toLocaleString("es-MX")}
                  </td>

                  <td className="px-6 py-5 text-sm text-slate-500">
                    {formatLastActivity(employee.lastActivityAt)}
                  </td>

                  <td className="px-6 py-5 text-right">
                    <Link
                      href={`/admin/empleados/${employee.id}`}
                      aria-label={`Ver detalle de ${employee.name}`}
                      className="inline-flex size-9 items-center justify-center rounded-lg bg-slate-100 text-slate-500 transition hover:bg-slate-200 hover:text-slate-900"
                    >
                      <MoreHorizontal aria-hidden="true" className="size-5" />
                    </Link>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <footer className="flex flex-col gap-3 border-t border-slate-200 px-6 py-4 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm text-slate-500">
          Mostrando {firstResult}–{lastResult} de {result.total} resultados
        </p>

        {result.totalPages > 0 && (
          <nav
            aria-label="Paginación de empleados"
            className="flex items-center gap-1"
          >
            {canGoPrevious ? (
              <Link
                href={getPageHref(filters, result.page - 1)}
                className="rounded-lg border border-slate-200 px-3 py-2 text-sm font-medium text-slate-600 transition hover:bg-slate-50"
              >
                Anterior
              </Link>
            ) : (
              <span className="cursor-not-allowed rounded-lg border border-slate-200 px-3 py-2 text-sm font-medium text-slate-300">
                Anterior
              </span>
            )}

            <span className="grid size-9 place-items-center rounded-lg bg-[var(--primary)] text-sm font-semibold text-white">
              {result.page}
            </span>

            {canGoNext ? (
              <Link
                href={getPageHref(filters, result.page + 1)}
                className="rounded-lg border border-slate-200 px-3 py-2 text-sm font-medium text-slate-600 transition hover:bg-slate-50"
              >
                Siguiente
              </Link>
            ) : (
              <span className="cursor-not-allowed rounded-lg border border-slate-200 px-3 py-2 text-sm font-medium text-slate-300">
                Siguiente
              </span>
            )}
          </nav>
        )}
      </footer>
    </section>
  );
}
