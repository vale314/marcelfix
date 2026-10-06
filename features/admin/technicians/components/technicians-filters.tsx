import { Search, X } from "lucide-react";
import Link from "next/link";

import type {
  ResolvedTechniciansFilters,
  TechniciansStatusFilter,
} from "@/features/admin/technicians/lib/resolve-technicians-filters";

type TechniciansFiltersProps = {
  filters: ResolvedTechniciansFilters;
};

const statusOptions: Array<{
  value: TechniciansStatusFilter;
  label: string;
}> = [
  { value: "todos", label: "Todos" },
  { value: "activos", label: "Activos" },
  { value: "inactivos", label: "Inactivos" },
];

export function TechniciansFilters({ filters }: TechniciansFiltersProps) {
  function getStatusHref(status: TechniciansStatusFilter) {
    const params = new URLSearchParams();

    if (status !== "todos") {
      params.set("estado", status);
    }

    if (filters.search) {
      params.set("buscar", filters.search);
    }

    const query = params.toString();

    return query ? `/admin/tecnicos?${query}` : "/admin/tecnicos";
  }

  const clearSearchParams = new URLSearchParams();

  if (filters.status !== "todos") {
    clearSearchParams.set("estado", filters.status);
  }

  const clearSearchQuery = clearSearchParams.toString();

  const clearSearchHref = clearSearchQuery
    ? `/admin/tecnicos?${clearSearchQuery}`
    : "/admin/tecnicos";

  return (
    <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
      <nav
        aria-label="Filtrar técnicos por estado"
        className="flex w-fit rounded-lg bg-slate-100 p-1"
      >
        {statusOptions.map((option) => {
          const isActive = filters.status === option.value;

          return (
            <Link
              key={option.value}
              href={getStatusHref(option.value)}
              aria-current={isActive ? "page" : undefined}
              className={`rounded-md px-4 py-2 text-sm font-semibold transition ${
                isActive
                  ? "bg-white text-slate-950 shadow-sm"
                  : "text-slate-500 hover:text-slate-950"
              }`}
            >
              {option.label}
            </Link>
          );
        })}
      </nav>

      <form
        action="/admin/tecnicos"
        method="get"
        className="flex w-full max-w-sm items-center gap-2"
      >
        {filters.status !== "todos" && (
          <input type="hidden" name="estado" value={filters.status} />
        )}

        <label className="relative min-w-0 flex-1">
          <span className="sr-only">Buscar técnico por nombre</span>

          <Search
            aria-hidden="true"
            className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400"
            strokeWidth={1.8}
          />

          <input
            type="search"
            name="buscar"
            defaultValue={filters.search}
            placeholder="Buscar técnico por nombre..."
            className="h-10 w-full rounded-lg border border-slate-300 bg-white pl-9 pr-9 text-sm text-slate-950 outline-none transition placeholder:text-slate-400 focus:border-[var(--primary)] focus:ring-2 focus:ring-blue-100"
          />

          {filters.search && (
            <Link
              href={clearSearchHref}
              aria-label="Limpiar búsqueda"
              title="Limpiar búsqueda"
              className="absolute right-2 top-1/2 grid size-6 -translate-y-1/2 place-items-center rounded-md text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
            >
              <X aria-hidden="true" className="size-4" />
            </Link>
          )}
        </label>

        <button type="submit" className="sr-only">
          Buscar
        </button>
      </form>
    </div>
  );
}
