import { ClipboardCheck } from "lucide-react";

import type { EmployeeDashboardActivityItem } from "@/features/employee/dashboard/queries/get-employee-dashboard";

type DashboardRecentActivityProps = {
  items: EmployeeDashboardActivityItem[];
};

const relativeTimeFormatter = new Intl.RelativeTimeFormat("es-MX", {
  numeric: "auto",
});

const dateTimeFormatter = new Intl.DateTimeFormat("es-MX", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "America/Mexico_City",
});

export function DashboardRecentActivity({
  items,
}: DashboardRecentActivityProps) {
  return (
    <section className="rounded-xl border border-slate-200 bg-white shadow-sm">
      <header className="border-b border-slate-200 px-6 py-5">
        <h2 className="text-lg font-semibold text-slate-950">
          Actividad reciente
        </h2>

        <p className="mt-1 text-sm text-slate-500">
          Últimos movimientos registrados en la sucursal.
        </p>
      </header>

      {items.length === 0 ? (
        <EmptyActivityState />
      ) : (
        <ol className="divide-y divide-slate-100 px-6">
          {items.map((item) => (
            <li key={item.id} className="flex gap-4 py-5">
              <div
                aria-hidden="true"
                className="mt-1 grid size-9 shrink-0 place-items-center rounded-full bg-blue-50 text-blue-700"
              >
                <ClipboardCheck className="size-4" strokeWidth={1.8} />
              </div>

              <div className="min-w-0 flex-1">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <p className="text-sm font-semibold text-slate-950">
                      {item.action}
                    </p>

                    <p className="mt-1 font-mono text-xs font-semibold text-slate-500">
                      Folio {item.folio}
                    </p>
                  </div>

                  <time
                    dateTime={item.createdAt}
                    title={dateTimeFormatter.format(new Date(item.createdAt))}
                    className="shrink-0 whitespace-nowrap text-xs text-slate-400"
                  >
                    {formatRelativeTime(item.createdAt)}
                  </time>
                </div>

                <p className="mt-2 text-sm leading-6 text-slate-600">
                  {item.detail}
                </p>

                {item.module && (
                  <span
                    className={`mt-3 inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${getModuleClassName(
                      item.module,
                    )}`}
                  >
                    {item.module}
                  </span>
                )}
              </div>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}

function getModuleClassName(module: string) {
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
      return "bg-cyan-50 text-cyan-700";

    default:
      return "bg-slate-100 text-slate-600";
  }
}

function formatRelativeTime(value: string) {
  const date = new Date(value);
  const differenceInMilliseconds = date.getTime() - Date.now();

  const minute = 60_000;
  const hour = 60 * minute;
  const day = 24 * hour;

  const absoluteDifference = Math.abs(differenceInMilliseconds);

  if (absoluteDifference < minute) {
    return "Ahora";
  }

  if (absoluteDifference < hour) {
    return relativeTimeFormatter.format(
      Math.round(differenceInMilliseconds / minute),
      "minute",
    );
  }

  if (absoluteDifference < day) {
    return relativeTimeFormatter.format(
      Math.round(differenceInMilliseconds / hour),
      "hour",
    );
  }

  if (absoluteDifference < 7 * day) {
    return relativeTimeFormatter.format(
      Math.round(differenceInMilliseconds / day),
      "day",
    );
  }

  return dateTimeFormatter.format(date);
}

function EmptyActivityState() {
  return (
    <div className="flex min-h-64 flex-col items-center justify-center px-6 py-12 text-center">
      <div className="grid size-12 place-items-center rounded-full bg-slate-100 text-slate-500">
        <ClipboardCheck
          aria-hidden="true"
          className="size-6"
          strokeWidth={1.8}
        />
      </div>

      <h3 className="mt-4 text-sm font-semibold text-slate-950">
        Sin actividad registrada
      </h3>

      <p className="mt-1 max-w-xs text-sm leading-6 text-slate-500">
        Los movimientos realizados en esta sucursal aparecerán aquí.
      </p>
    </div>
  );
}
