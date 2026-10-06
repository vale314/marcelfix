import { CalendarDays } from "lucide-react";
import Link from "next/link";

import type { MetricsPeriod } from "@/features/admin/metrics/lib/resolve-metrics-filters";

type TechnicianActivityFiltersProps = {
  technicianId: string;
  filters: {
    period: MetricsPeriod;
    from: string;
    to: string;
    auditSearch: string;
    auditPage: number;
  };
};

const periods: Array<{
  value: MetricsPeriod;
  label: string;
}> = [
  { value: "dia", label: "Día" },
  { value: "semana", label: "Semana" },
  { value: "mes", label: "Mes" },
  { value: "personalizado", label: "Personalizado" },
];

export function TechnicianActivityFilters({
  technicianId,
  filters,
}: TechnicianActivityFiltersProps) {
  function getPeriodHref(period: MetricsPeriod) {
    const params = new URLSearchParams();

    params.set("periodo", period);

    if (period === "personalizado") {
      params.set("desde", filters.from);
      params.set("hasta", filters.to);
    }

    if (filters.auditSearch) {
      params.set("folio", filters.auditSearch);
    }

    if (filters.auditPage > 1) {
      params.set("pagina_auditoria", String(filters.auditPage));
    }

    return `/admin/tecnicos/${technicianId}?${params.toString()}`;
  }

  return (
    <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex flex-col gap-4">
        <div>
          <h2 className="text-base font-semibold text-slate-950">
            Actividad del técnico
          </h2>

          <p className="mt-1 text-sm text-slate-500">
            Selecciona el periodo utilizado para calcular las métricas.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          {periods.map((period) => {
            const isActive = filters.period === period.value;

            return (
              <Link
                key={period.value}
                href={getPeriodHref(period.value)}
                aria-current={isActive ? "page" : undefined}
                className={`rounded-lg px-4 py-2 text-sm font-semibold transition ${
                  isActive
                    ? "bg-[var(--primary)] text-white!"
                    : "border border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                }`}
              >
                {period.label}
              </Link>
            );
          })}
        </div>

        {filters.period === "personalizado" && (
          <form
            action={`/admin/tecnicos/${technicianId}`}
            method="get"
            className="grid gap-4 border-t border-slate-200 pt-4 sm:grid-cols-[1fr_1fr_auto]"
          >
            <input type="hidden" name="periodo" value="personalizado" />

            {filters.auditSearch && (
              <input type="hidden" name="folio" value={filters.auditSearch} />
            )}

            {filters.auditPage > 1 && (
              <input
                type="hidden"
                name="pagina_auditoria"
                value={filters.auditPage}
              />
            )}

            <label className="space-y-2">
              <span className="text-sm font-medium text-slate-700">Desde</span>

              <input
                type="date"
                name="desde"
                defaultValue={filters.from}
                required
                className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-950 outline-none transition focus:border-[var(--primary)] focus:ring-2 focus:ring-blue-100"
              />
            </label>

            <label className="space-y-2">
              <span className="text-sm font-medium text-slate-700">Hasta</span>

              <input
                type="date"
                name="hasta"
                defaultValue={filters.to}
                required
                className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-950 outline-none transition focus:border-[var(--primary)] focus:ring-2 focus:ring-blue-100"
              />
            </label>

            <button
              type="submit"
              className="flex h-10 items-center justify-center gap-2 self-end rounded-lg bg-[var(--primary)] px-4 text-sm font-semibold text-white! transition hover:opacity-90"
            >
              <CalendarDays className="size-4" />
              Aplicar
            </button>
          </form>
        )}
      </div>
    </section>
  );
}
