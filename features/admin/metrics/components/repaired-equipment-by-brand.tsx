import type { BrandRepairsResult } from "@/features/admin/metrics/lib/brand-repairs";

type RepairedEquipmentByBrandProps = {
  result: BrandRepairsResult;
};

const numberFormatter = new Intl.NumberFormat("es-MX");
const percentageFormatter = new Intl.NumberFormat("es-MX", {
  style: "percent",
  maximumFractionDigits: 1,
});

export function RepairedEquipmentByBrand({
  result,
}: RepairedEquipmentByBrandProps) {
  return (
    <section
      aria-labelledby="repaired-equipment-by-brand-title"
      className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm"
    >
      <header className="flex flex-wrap items-start justify-between gap-4 p-5">
        <div className="max-w-2xl">
          <h2
            id="repaired-equipment-by-brand-title"
            className="text-lg font-semibold text-slate-950"
          >
            Equipos reparados por marca
          </h2>

          <p className="mt-1 text-sm leading-6 text-slate-500">
            Equipos con al menos una reparación finalizada durante el periodo.
            Cada folio cuenta una sola vez.
          </p>
        </div>

        {result.status === "success" ? (
          <div className="rounded-lg bg-blue-50 px-4 py-3 text-right">
            <p className="text-xs font-medium text-slate-600">
              Total de equipos
            </p>

            <p className="mt-1 text-2xl font-bold tabular-nums text-primary">
              {numberFormatter.format(result.data.totalEquipment)}
            </p>
          </div>
        ) : null}
      </header>

      {result.status === "error" ? (
        <p
          role="alert"
          className="mx-5 mb-5 rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800"
        >
          {result.message}
        </p>
      ) : (
        <>
          <div className="overflow-x-auto border-t border-slate-200">
            <table className="w-full min-w-[480px] border-collapse text-sm">
              <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                <tr>
                  <th
                    scope="col"
                    className="w-3/5 px-5 py-3 text-left font-semibold"
                  >
                    Marca
                  </th>

                  <th scope="col" className="px-5 py-3 text-right font-semibold">
                    Equipos
                  </th>

                  <th scope="col" className="px-5 py-3 text-right font-semibold">
                    Del total
                  </th>
                </tr>
              </thead>

              <tbody className="divide-y divide-slate-200">
                {result.data.rows.length === 0 ? (
                  <tr>
                    <td
                      colSpan={3}
                      className="px-5 py-12 text-center leading-6 text-slate-500"
                    >
                      No hay equipos con reparaciones finalizadas para los
                      filtros seleccionados.
                    </td>
                  </tr>
                ) : (
                  result.data.rows.map((row) => (
                    <tr
                      key={row.brandKey}
                      className="transition hover:bg-slate-50"
                    >
                      <th
                        scope="row"
                        className="px-5 py-4 text-left font-semibold text-slate-900"
                      >
                        <span className="break-words">{row.brandName}</span>

                        <div
                          aria-hidden="true"
                          className="mt-2 h-2 overflow-hidden rounded-full bg-slate-100"
                        >
                          <div
                            className="h-full min-w-px rounded-full bg-primary"
                            style={{ width: `${row.percentage}%` }}
                          />
                        </div>
                      </th>

                      <td className="px-5 py-4 text-right tabular-nums text-slate-700">
                        {numberFormatter.format(row.equipmentCount)}
                      </td>

                      <td className="px-5 py-4 text-right tabular-nums text-slate-700">
                        {percentageFormatter.format(row.percentage / 100)}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          <p className="border-t border-slate-200 px-5 py-4 text-xs leading-5 text-slate-500">
            Las fechas corresponden a la finalización de la reparación. El
            filtro de empleado corresponde a quien recibió el equipo.
          </p>
        </>
      )}
    </section>
  );
}
