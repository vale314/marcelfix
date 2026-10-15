import Link from "next/link";

import { GLOBAL_FOLIO_STATES } from "@/features/employee/repairs/lib/repair-list";
import { formatTransferDate } from "@/features/employee/transfers/lib/transfer-presentation";
import { WorkshopDashboardRefresh } from "@/features/technician/dashboard/components/workshop-dashboard-refresh";
import {
  WORKSHOP_DASHBOARD_METRICS,
  type WorkshopDashboardData,
} from "@/features/technician/dashboard/lib/workshop-dashboard";

const numberFormatter = new Intl.NumberFormat("es-MX");
const tableColumns = [
  "Folio",
  "Equipo",
  "Número de reparaciones",
  "Estado general",
  "Sucursal origen",
  "Ver detalle",
];

export function WorkshopDashboard({ data }: { data: WorkshopDashboardData }) {
  const unavailableMetrics = Object.values(data.metrics).some((value) => value === null);
  const recent = data.recentEquipment;

  return (
    <div className="mx-auto max-w-7xl">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <header>
          <p className="text-base text-slate-600">Hola, técnicos</p>
          <h1 className="mt-2 text-3xl font-bold tracking-tight text-slate-900">
            Inicio
          </h1>
          <p className="mt-2 text-base text-slate-500">
            Resumen operativo del taller y reparaciones pendientes
          </p>
        </header>
        <WorkshopDashboardRefresh />
      </div>

      {unavailableMetrics && (
        <p role="alert" className="mt-6 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
          Algunos indicadores no pudieron cargarse. Pulsa Actualizar resumen para intentarlo nuevamente.
        </p>
      )}

      <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
        {WORKSHOP_DASHBOARD_METRICS.map((metric) => {
          const value = data.metrics[metric.key];

          return (
            <article key={metric.key}>
              <Link
                href={metric.href}
                prefetch={false}
                aria-label={`${metric.label}: ${value === null ? "dato no disponible" : numberFormatter.format(value)}. Ver listado`}
                className="block h-full min-h-40 rounded-xl border border-slate-200 bg-white p-4 shadow-sm transition hover:border-blue-300 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
              >
                <span className="inline-flex rounded-full bg-indigo-50 px-2.5 py-1 text-xs font-semibold text-slate-600">
                  {metric.group}
                </span>
                <h2 className="mt-2 text-sm font-medium text-slate-600">
                  {metric.label}
                </h2>
                <p className="mt-3 text-4xl font-semibold tracking-tight text-slate-900">
                  {value === null ? (
                    <>
                      <span aria-hidden="true">—</span>
                      <span className="sr-only">Dato no disponible</span>
                    </>
                  ) : numberFormatter.format(value)}
                </p>
              </Link>
            </article>
          );
        })}
      </div>

      <section aria-labelledby="workshop-recent-equipment" className="mt-8 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-200 px-5 py-4">
          <div>
            <h2 id="workshop-recent-equipment" className="text-lg font-semibold text-slate-900">
              Equipos recientes
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              Última actividad de los equipos que permanecen en el taller.
            </p>
          </div>
          <Link href="/tecnico/equipos" prefetch={false} className="rounded text-sm font-semibold text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary">
            Ver todos
          </Link>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] text-left">
            <caption className="sr-only">Equipos recientes del taller, ordenados por última actividad</caption>
            <thead className="border-b border-slate-200">
              <tr>
                {tableColumns.map((column) => (
                  <th key={column} scope="col" className="px-4 py-4 text-xs font-semibold text-slate-600">
                    {column}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {recent.status === "error" ? (
                <tr>
                  <td colSpan={tableColumns.length} className="px-5 py-10 text-center text-sm text-red-700">
                    <p role="alert">{recent.message}</p>
                  </td>
                </tr>
              ) : recent.items.length === 0 ? (
                <tr>
                  <td colSpan={tableColumns.length} className="px-5 py-12 text-center text-sm text-slate-500">
                    Los equipos aparecerán aquí después de confirmar su recepción en el taller.
                  </td>
                </tr>
              ) : recent.items.map((item) => {
                const state = GLOBAL_FOLIO_STATES[item.state];

                return (
                  <tr key={item.id} className="align-middle transition hover:bg-slate-50/60">
                    <td className="whitespace-nowrap px-4 py-4">
                      <p className="font-mono text-sm font-semibold text-slate-900">{item.folio}</p>
                      <p className="mt-1 text-xs text-slate-500">{formatTransferDate(item.updatedAt)}</p>
                    </td>
                    <td className="px-4 py-4 text-sm text-slate-700">{item.equipmentName}</td>
                    <td className="px-4 py-4 text-sm text-slate-700">{numberFormatter.format(item.repairCount)}</td>
                    <td className="px-4 py-4">
                      <span className={`inline-flex whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-semibold ${state.className}`}>
                        {state.label}
                      </span>
                    </td>
                    <td className="px-4 py-4 text-sm text-slate-700">{item.branchName}</td>
                    <td className="px-4 py-4">
                      <Link href={`/tecnico/equipos/${item.id}`} prefetch={false} aria-label={`Ver detalle de ${item.folio}`} className="inline-flex whitespace-nowrap rounded-lg border border-blue-200 bg-blue-50 px-3 py-2 text-xs font-semibold text-primary transition hover:bg-blue-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2">
                        Ver detalle
                      </Link>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
