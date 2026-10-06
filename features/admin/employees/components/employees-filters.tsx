import { Search } from "lucide-react";
import Link from "next/link";

import type {
  EmployeeStatusFilter,
  ResolvedEmployeesFilters,
} from "@/features/admin/employees/lib/resolve-employees-filters";

type EmployeesFiltersProps = {
  filters: ResolvedEmployeesFilters;
};

const statusOptions: Array<{
  value: EmployeeStatusFilter;
  label: string;
}> = [
  {
    value: "todos",
    label: "Todos",
  },
  {
    value: "activos",
    label: "Activos",
  },
  {
    value: "inactivos",
    label: "Inactivos",
  },
];

function getStatusHref(status: EmployeeStatusFilter, search: string) {
  const params = new URLSearchParams();

  if (status !== "todos") {
    params.set("estado", status);
  }

  if (search) {
    params.set("buscar", search);
  }

  const query = params.toString();

  return query ? `/admin/empleados?${query}` : "/admin/empleados";
}

export function EmployeesFilters({ filters }: EmployeesFiltersProps) {
  return (
    <section
      aria-label="Filtros de empleados"
      className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between"
    >
      <div className="inline-flex w-fit rounded-lg bg-slate-100 p-1">
        {statusOptions.map((option) => {
          const isActive = filters.status === option.value;

          return (
            <Link
              key={option.value}
              href={getStatusHref(option.value, filters.search)}
              aria-current={isActive ? "page" : undefined}
              className={`rounded-md px-5 py-2 text-sm font-medium transition ${
                isActive
                  ? "bg-white text-slate-900 shadow-sm"
                  : "text-slate-500 hover:text-slate-900"
              }`}
            >
              {option.label}
            </Link>
          );
        })}
      </div>

      <form
        action="/admin/empleados"
        method="get"
        className="relative w-full md:w-80"
      >
        {filters.status !== "todos" && (
          <input type="hidden" name="estado" value={filters.status} />
        )}

        <label htmlFor="employee-search" className="sr-only">
          Buscar empleado por nombre
        </label>

        <Search
          aria-hidden="true"
          className="pointer-events-none absolute left-3 top-1/2 size-5 -translate-y-1/2 text-slate-400"
          strokeWidth={2}
        />

        <input
          id="employee-search"
          name="buscar"
          type="search"
          defaultValue={filters.search}
          placeholder="Buscar empleado por nombre..."
          autoComplete="off"
          className="h-10 w-full rounded-lg border border-slate-200 bg-white pl-10 pr-4 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-[var(--primary)] focus:ring-2 focus:ring-blue-100"
        />

        <button type="submit" className="sr-only">
          Buscar
        </button>
      </form>
    </section>
  );
}
