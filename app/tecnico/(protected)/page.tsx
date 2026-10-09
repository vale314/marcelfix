import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { getWorkshopSession } from "@/features/technician/auth/queries/get-workshop-session";

export const metadata: Metadata = {
  title: "Inicio del taller",
};

const metricCards = [
  {
    group: "Equipos",
    label: "Equipos por llegar",
  },
  {
    group: "Equipos",
    label: "Equipos en reparación",
  },
  {
    group: "Equipos",
    label: "Equipos finalizados",
  },
  {
    group: "Reparaciones",
    label: "Reparaciones autorizadas",
  },
  {
    group: "Reparaciones",
    label: "Pendientes de cotización",
  },
];

const tableColumns = [
  "Folio",
  "Equipo",
  "Número de reparaciones",
  "Estado general",
  "Sucursal origen",
  "Ver detalle",
];

export default async function TechnicianDashboardPage() {
  const session = await getWorkshopSession();

  if (!session) {
    redirect("/tecnico/login");
  }

  return (
    <main className="px-4 py-6 lg:px-8 lg:py-8">
      <div className="mx-auto max-w-7xl">
        <p className="text-base text-slate-600">Hola, técnicos</p>

        <h1 className="mt-2 text-3xl font-bold tracking-tight text-slate-900">
          Inicio
        </h1>

        <p className="mt-2 text-base text-slate-500">
          Resumen operativo del taller y reparaciones asignadas
        </p>

        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
          {metricCards.map((metric) => (
            <article
              key={metric.label}
              className="min-h-40 rounded-xl border border-slate-200 bg-white p-4 shadow-sm"
            >
              <span className="inline-flex rounded-full bg-indigo-50 px-2.5 py-1 text-xs font-semibold text-slate-600">
                {metric.group}
              </span>

              <h2 className="mt-2 text-sm font-medium text-slate-600">
                {metric.label}
              </h2>

              <p className="mt-3 text-4xl font-semibold tracking-tight text-slate-900">
                <span aria-hidden="true">—</span>
                <span className="sr-only">Dato no disponible</span>
              </p>
            </article>
          ))}
        </div>

        <section className="mt-8 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
          <div className="border-b border-slate-200 px-5 py-4">
            <h2 className="text-lg font-semibold text-slate-900">
              Equipos recientes
            </h2>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-left">
              <caption className="sr-only">
                Equipos recientes del taller
              </caption>

              <thead className="border-b border-slate-200">
                <tr>
                  {tableColumns.map((column) => (
                    <th
                      key={column}
                      scope="col"
                      className="px-4 py-4 text-xs font-semibold text-slate-600"
                    >
                      {column}
                    </th>
                  ))}
                </tr>
              </thead>

              <tbody>
                <tr>
                  <td
                    colSpan={tableColumns.length}
                    className="px-5 py-12 text-center text-sm text-slate-500"
                  >
                    La información de los equipos recientes aparecerá aquí.
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </main>
  );
}
