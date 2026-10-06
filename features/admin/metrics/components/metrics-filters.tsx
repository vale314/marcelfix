"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useTransition } from "react";

type FilterOption = {
  id: string;
  name: string;
};

type MetricsFiltersProps = {
  branches: FilterOption[];
  employees: FilterOption[];
};

type MetricsPeriod = "dia" | "semana" | "mes" | "personalizado";

const periodOptions: Array<{
  label: string;
  value: MetricsPeriod;
}> = [
  { label: "Día", value: "dia" },
  { label: "Semana", value: "semana" },
  { label: "Mes", value: "mes" },
  { label: "Personalizado", value: "personalizado" },
];

function formatInputDate(date: Date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
}

function getPresetRange(period: MetricsPeriod) {
  const end = new Date();
  const start = new Date(end);

  if (period === "semana") {
    const daysSinceMonday = (start.getDay() + 6) % 7;
    start.setDate(start.getDate() - daysSinceMonday);
  }

  if (period === "mes" || period === "personalizado") {
    start.setDate(1);
  }

  return {
    from: formatInputDate(start),
    to: formatInputDate(end),
  };
}

function isMetricsPeriod(value: string | null): value is MetricsPeriod {
  return periodOptions.some((option) => option.value === value);
}

export function MetricsFilters({ branches, employees }: MetricsFiltersProps) {
  const pathname = usePathname();
  const router = useRouter();
  const searchParams = useSearchParams();
  const [isPending, startTransition] = useTransition();

  const periodParameter = searchParams.get("periodo");
  const period = isMetricsPeriod(periodParameter) ? periodParameter : "mes";
  const presetRange = getPresetRange(period);

  const from = searchParams.get("desde") ?? presetRange.from;
  const to = searchParams.get("hasta") ?? presetRange.to;
  const branchId = searchParams.get("sucursal") ?? "";
  const employeeId = searchParams.get("empleado") ?? "";

  function updateFilters(updates: Record<string, string | null>) {
    const params = new URLSearchParams(searchParams.toString());

    Object.entries(updates).forEach(([name, value]) => {
      if (value) {
        params.set(name, value);
      } else {
        params.delete(name);
      }
    });

    const query = params.toString();

    startTransition(() => {
      router.replace(query ? `${pathname}?${query}` : pathname, {
        scroll: false,
      });
    });
  }

  function selectPeriod(nextPeriod: MetricsPeriod) {
    if (nextPeriod === "personalizado") {
      updateFilters({
        periodo: nextPeriod,
        desde: from,
        hasta: to,
      });

      return;
    }

    const range = getPresetRange(nextPeriod);

    updateFilters({
      periodo: nextPeriod,
      desde: range.from,
      hasta: range.to,
    });
  }

  function clearFilters() {
    const today = getPresetRange("dia");

    updateFilters({
      periodo: "dia",
      desde: today.from,
      hasta: today.to,
      sucursal: null,
      empleado: null,
    });
  }

  return (
    <section
      aria-label="Filtros de métricas"
      aria-busy={isPending}
      className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm"
    >
      <div className="grid gap-5 xl:grid-cols-[minmax(0,2fr)_180px_160px_auto] xl:items-end">
        <div>
          <p className="mb-2 text-xs font-semibold uppercase text-slate-500">
            Periodo
          </p>

          <div className="flex flex-wrap gap-3">
            <div className="flex rounded-lg bg-slate-100 p-1">
              {periodOptions.map((option) => {
                const isActive = period === option.value;

                return (
                  <button
                    key={option.value}
                    type="button"
                    aria-pressed={isActive}
                    disabled={isPending}
                    onClick={() => selectPeriod(option.value)}
                    className={[
                      "rounded-md px-3 py-2 text-sm font-medium transition",
                      isActive
                        ? "bg-white text-primary shadow-sm"
                        : "text-slate-600 hover:text-slate-950",
                    ].join(" ")}
                  >
                    {option.label}
                  </button>
                );
              })}
            </div>

            <div className="flex h-11 items-center gap-2 rounded-lg border border-blue-400 bg-white px-3">
              <input
                type="date"
                aria-label="Fecha inicial"
                value={from}
                max={to}
                disabled={isPending}
                onChange={(event) =>
                  updateFilters({
                    periodo: "personalizado",
                    desde: event.target.value,
                  })
                }
                className="w-[125px] min-w-0 bg-transparent text-sm text-primary outline-none"
              />

              <span className="text-slate-400">—</span>

              <input
                type="date"
                aria-label="Fecha final"
                value={to}
                min={from}
                disabled={isPending}
                onChange={(event) =>
                  updateFilters({
                    periodo: "personalizado",
                    hasta: event.target.value,
                  })
                }
                className="w-[125px] min-w-0 bg-transparent text-sm text-primary outline-none"
              />
            </div>
          </div>
        </div>

        <label className="block">
          <span className="mb-2 block text-xs font-semibold uppercase text-slate-500">
            Sucursal
          </span>

          <select
            value={branchId}
            disabled={isPending}
            onChange={(event) =>
              updateFilters({
                sucursal: event.target.value || null,
              })
            }
            className="h-11 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-700 outline-none focus:border-primary"
          >
            <option value="">Todas</option>

            {branches.map((branch) => (
              <option key={branch.id} value={branch.id}>
                {branch.name}
              </option>
            ))}
          </select>
        </label>

        <label className="block">
          <span className="mb-2 block text-xs font-semibold uppercase text-slate-500">
            Empleado
          </span>

          <select
            value={employeeId}
            disabled={isPending}
            onChange={(event) =>
              updateFilters({
                empleado: event.target.value || null,
              })
            }
            className="h-11 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-700 outline-none focus:border-primary"
          >
            <option value="">Todos</option>

            {employees.map((employee) => (
              <option key={employee.id} value={employee.id}>
                {employee.name}
              </option>
            ))}
          </select>
        </label>

        <button
          type="button"
          disabled={isPending}
          onClick={clearFilters}
          className="h-11 whitespace-nowrap px-2 text-sm font-semibold text-primary transition hover:opacity-70 disabled:opacity-50"
        >
          Limpiar filtros
        </button>
      </div>
    </section>
  );
}
