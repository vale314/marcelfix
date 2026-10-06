import type { MetricsActivityPoint } from "@/features/admin/metrics/queries/get-metrics-summary";

type ActivityChartProps = {
  data: MetricsActivityPoint[];
};

const dateFormatter = new Intl.DateTimeFormat("es-MX", {
  day: "numeric",
  month: "short",
  timeZone: "UTC",
});

function formatDate(value: string) {
  return dateFormatter.format(new Date(`${value}T00:00:00Z`)).replace(".", "");
}

function getAxisStep(maximum: number) {
  return Math.max(1, Math.ceil(maximum / 4));
}

export function ActivityChart({ data }: ActivityChartProps) {
  const maximumActions = Math.max(0, ...data.map((point) => point.actions));

  const hasActivity = maximumActions > 0;
  const axisStep = getAxisStep(maximumActions);
  const axisMaximum = axisStep * 4;

  const axisValues = [axisMaximum, axisStep * 3, axisStep * 2, axisStep, 0];

  const chartMinimumWidth = Math.max(720, data.length * 52);

  return (
    <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
      <header>
        <h2 className="text-lg font-semibold text-slate-950">
          Actividad por periodo
        </h2>

        <p className="mt-1 text-sm text-slate-500">
          Comportamiento de la actividad registrada durante el rango
          seleccionado.
        </p>
      </header>

      {!hasActivity ? (
        <div className="mt-6 grid h-56 place-items-center rounded-lg border border-dashed border-slate-200 bg-slate-50">
          <div className="text-center">
            <p className="text-sm font-medium text-slate-700">
              No hay actividad registrada
            </p>

            <p className="mt-1 text-sm text-slate-500">
              No se encontraron acciones para los filtros seleccionados.
            </p>
          </div>
        </div>
      ) : (
        <div className="mt-6 flex gap-3">
          <div
            aria-hidden="true"
            className="flex h-60 w-8 shrink-0 flex-col justify-between pb-8 text-right text-xs text-slate-400"
          >
            {axisValues.map((value, index) => (
              <span key={`${value}-${index}`}>{value}</span>
            ))}
          </div>

          <div className="min-w-0 flex-1 overflow-x-auto pb-2">
            <div
              className="relative h-60"
              style={{
                minWidth: `${chartMinimumWidth}px`,
              }}
            >
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-0 top-0 bottom-8 flex flex-col justify-between"
              >
                {axisValues.map((value, index) => (
                  <div
                    key={`${value}-${index}`}
                    className="border-t border-slate-200"
                  />
                ))}
              </div>

              <div
                className="relative grid h-full items-end gap-3 px-2"
                style={{
                  gridTemplateColumns: `repeat(${data.length}, minmax(36px, 1fr))`,
                }}
              >
                {data.map((point) => {
                  const height = Math.max(
                    4,
                    (point.actions / axisMaximum) * 100,
                  );

                  return (
                    <div
                      key={point.date}
                      className="flex h-full min-w-0 flex-col justify-end"
                    >
                      <div className="flex min-h-0 flex-1 items-end justify-center pt-4">
                        <div
                          role="img"
                          aria-label={`${formatDate(point.date)}: ${
                            point.actions
                          } acciones`}
                          title={`${point.actions} acciones`}
                          className="w-5 rounded-t bg-primary transition hover:opacity-80"
                          style={{
                            height: `${height}%`,
                          }}
                        />
                      </div>

                      <span className="mt-2 h-6 truncate text-center text-xs text-slate-500">
                        {formatDate(point.date)}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
