import { Search, X } from "lucide-react";
import Link from "next/link";

import type { ResolvedBranchesFilters } from "@/features/admin/branches/lib/resolve-branches-filters";

type BranchesFiltersProps = {
  filters: ResolvedBranchesFilters;
};

const statusOptions = [
  {
    value: "todas",
    label: "Todos",
  },
  {
    value: "activas",
    label: "Activas",
  },
  {
    value: "inactivas",
    label: "Inactivas",
  },
] as const;

export function BranchesFilters({ filters }: BranchesFiltersProps) {
  function getStatusHref(status: ResolvedBranchesFilters["status"]) {
    const params = new URLSearchParams();

    if (status !== "todas") {
      params.set("estado", status);
    }

    if (filters.search) {
      params.set("buscar", filters.search);
    }

    const query = params.toString();

    return query ? `/admin/sucursales?${query}` : "/admin/sucursales";
  }

  const clearSearchParams = new URLSearchParams();

  if (filters.status !== "todas") {
    clearSearchParams.set("estado", filters.status);
  }

  const clearSearchQuery = clearSearchParams.toString();

  const clearSearchHref = clearSearchQuery
    ? `/admin/sucursales?${clearSearchQuery}`
    : "/admin/sucursales";

  return (
    <section className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
      <div className="inline-flex w-fit rounded-xl bg-slate-100 p-1">
        {statusOptions.map((option) => {
          const isActive = filters.status === option.value;

          return (
            <Link
              key={option.value}
              href={getStatusHref(option.value)}
              aria-current={isActive ? "page" : undefined}
              className={`rounded-lg px-4 py-2 text-sm font-semibold transition ${
                isActive
                  ? "bg-white text-slate-950 shadow-sm"
                  : "text-slate-600 hover:text-slate-950"
              }`}
            >
              {option.label}
            </Link>
          );
        })}
      </div>

      <form
        action="/admin/sucursales"
        method="get"
        className="flex w-full max-w-md gap-2"
      >
        {filters.status !== "todas" && (
          <input type="hidden" name="estado" value={filters.status} />
        )}

        <label className="relative min-w-0 flex-1">
          <span className="sr-only">Buscar sucursal por nombre</span>

          <Search
            aria-hidden="true"
            className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400"
            strokeWidth={1.8}
          />

          <input
            type="search"
            name="buscar"
            defaultValue={filters.search}
            placeholder="Buscar sucursal por nombre..."
            className="h-11 w-full rounded-lg border border-slate-300 bg-white pl-9 pr-3 text-sm text-slate-950 outline-none transition placeholder:text-slate-400 focus:border-[var(--primary)] focus:ring-2 focus:ring-blue-100"
          />
        </label>

        <button
          type="submit"
          className="h-11 rounded-lg bg-[var(--primary)] px-4 text-sm font-semibold text-white! transition hover:opacity-90"
        >
          Buscar
        </button>

        {filters.search && (
          <Link
            href={clearSearchHref}
            aria-label="Limpiar búsqueda"
            title="Limpiar búsqueda"
            className="grid size-11 shrink-0 place-items-center rounded-lg border border-slate-300 bg-white text-slate-500 transition hover:bg-slate-50 hover:text-slate-950"
          >
            <X aria-hidden="true" className="size-4" />
          </Link>
        )}
      </form>
    </section>
  );
}
