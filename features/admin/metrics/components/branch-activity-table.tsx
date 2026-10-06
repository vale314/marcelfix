import type { BranchActivityRow } from "@/features/admin/metrics/queries/get-period-activity";

type BranchActivityTableProps = {
  rows: BranchActivityRow[];
};

const numberFormatter = new Intl.NumberFormat("es-MX");

export function BranchActivityTable({ rows }: BranchActivityTableProps) {
  return (
    <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
      <header className="p-5">
        <h2 className="text-lg font-semibold text-slate-950">
          Actividad por sucursal
        </h2>

        <p className="mt-1 text-sm text-slate-500">
          Comparación de la actividad registrada por cada sucursal durante el
          periodo seleccionado.
        </p>
      </header>

      <div className="overflow-x-auto border-t border-slate-200">
        <table className="w-full min-w-[950px] border-collapse text-sm">
          <thead className="bg-slate-50 text-xs uppercase text-slate-500">
            <tr>
              <th scope="col" className="px-5 py-3 text-left font-semibold">
                Sucursal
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

              <th scope="col" className="px-5 py-3 text-right font-semibold">
                Empleados con actividad
              </th>
            </tr>
          </thead>

          <tbody className="divide-y divide-slate-200">
            {rows.length === 0 ? (
              <tr>
                <td
                  colSpan={6}
                  className="px-5 py-12 text-center text-sm text-slate-500"
                >
                  No hay actividad de sucursales durante este periodo.
                </td>
              </tr>
            ) : (
              rows.map((branch) => (
                <tr
                  key={branch.branchId}
                  className="transition hover:bg-slate-50"
                >
                  <th
                    scope="row"
                    className="whitespace-nowrap px-5 py-4 text-left font-semibold text-slate-900"
                  >
                    {branch.branchName}
                  </th>

                  <td className="px-5 py-4 text-right text-slate-700">
                    {numberFormatter.format(branch.actions)}
                  </td>

                  <td className="px-5 py-4 text-right text-slate-700">
                    {numberFormatter.format(branch.workedFolios)}
                  </td>

                  <td className="px-5 py-4 text-right text-slate-700">
                    {numberFormatter.format(branch.registeredFolios)}
                  </td>

                  <td className="px-5 py-4 text-right text-slate-700">
                    {numberFormatter.format(branch.deliveredFolios)}
                  </td>

                  <td className="px-5 py-4 text-right text-slate-700">
                    {numberFormatter.format(branch.employeesWithActivity)}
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
