import type { EmployeeActivityRow } from "@/features/admin/metrics/queries/get-period-activity";

type EmployeeActivityTableProps = {
  rows: EmployeeActivityRow[];
};

const numberFormatter = new Intl.NumberFormat("es-MX");

export function EmployeeActivityTable({ rows }: EmployeeActivityTableProps) {
  return (
    <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
      <header className="p-5">
        <h2 className="text-lg font-semibold text-slate-950">
          Actividad por empleado
        </h2>

        <p className="mt-1 text-sm text-slate-500">
          Resumen de las acciones y folios trabajados durante el periodo
          seleccionado.
        </p>
      </header>

      <div className="overflow-x-auto border-t border-slate-200">
        <table className="min-w-[850px] w-full border-collapse text-sm">
          <thead className="bg-slate-50 text-xs uppercase text-slate-500">
            <tr>
              <th scope="col" className="px-5 py-3 text-left font-semibold">
                Empleado
              </th>

              <th scope="col" className="px-5 py-3 text-right font-semibold">
                Acciones
              </th>

              <th scope="col" className="px-5 py-3 text-right font-semibold">
                Folios trabajados
              </th>

              <th scope="col" className="px-5 py-3 text-right font-semibold">
                Folios dados de alta
              </th>

              <th scope="col" className="px-5 py-3 text-right font-semibold">
                Equipos entregados
              </th>
            </tr>
          </thead>

          <tbody className="divide-y divide-slate-200">
            {rows.length === 0 ? (
              <tr>
                <td
                  colSpan={5}
                  className="px-5 py-12 text-center text-sm text-slate-500"
                >
                  No hay actividad de empleados durante este periodo.
                </td>
              </tr>
            ) : (
              rows.map((employee) => (
                <tr
                  key={employee.employeeId}
                  className="transition hover:bg-slate-50"
                >
                  <th
                    scope="row"
                    className="whitespace-nowrap px-5 py-4 text-left font-semibold text-slate-900"
                  >
                    {employee.employeeName}
                  </th>

                  <td className="px-5 py-4 text-right text-slate-700">
                    {numberFormatter.format(employee.actions)}
                  </td>

                  <td className="px-5 py-4 text-right text-slate-700">
                    {numberFormatter.format(employee.workedFolios)}
                  </td>

                  <td className="px-5 py-4 text-right text-slate-700">
                    {numberFormatter.format(employee.registeredFolios)}
                  </td>

                  <td className="px-5 py-4 text-right text-slate-700">
                    {numberFormatter.format(employee.deliveredFolios)}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}
