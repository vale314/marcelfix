"use client";

import {
  ChevronLeft,
  ChevronRight,
  LoaderCircle,
  RefreshCw,
  Search,
  X,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition, type FormEvent } from "react";

import {
  EMPLOYEE_REPAIRS_PAGE_SIZE,
  GLOBAL_FOLIO_STATES,
  REPAIR_LIST_SORT_OPTIONS,
  getRepairListHref,
  getRepairListPages,
  normalizeRepairListFilters,
  type EmployeeRepairListResult,
  type RepairListFilters,
} from "@/features/employee/repairs/lib/repair-list";

import Link from "next/link";

type EmployeeRepairsListProps = {
  result: EmployeeRepairListResult;
};

const dateFormatter = new Intl.DateTimeFormat("es-MX", {
  day: "2-digit",
  month: "short",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  timeZone: "America/Mexico_City",
});

function formatDate(value: string) {
  const date = new Date(value);

  return Number.isNaN(date.getTime())
    ? "Sin fecha"
    : dateFormatter.format(date);
}

export function EmployeeRepairsList({ result }: EmployeeRepairsListProps) {
  const router = useRouter();
  const [search, setSearch] = useState(result.filters.search);
  const [isPending, startTransition] = useTransition();

  function navigate(filters: RepairListFilters) {
    startTransition(() => {
      router.push(getRepairListHref(filters), { scroll: false });
    });
  }

  function applyFilters(sort = result.filters.sort) {
    const filters = normalizeRepairListFilters({
      search,
      sort,
      page: 1,
    });

    setSearch(filters.search);
    navigate(filters);
  }

  function clearSearch() {
    setSearch("");

    navigate({
      ...result.filters,
      search: "",
      page: 1,
    });
  }

  function handleSearchChange(nextValue: string) {
    if (nextValue.trim() === "") {
      clearSearch();
      return;
    }

    setSearch(nextValue);
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    applyFilters();
  }

  function refreshList() {
    startTransition(() => router.refresh());
  }

  return (
    <div className="space-y-5" aria-busy={isPending}>
      <form
        onSubmit={handleSubmit}
        aria-label="Buscar y ordenar equipos"
        className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm xl:flex-row"
      >
        <div className="relative min-w-0 flex-1">
          <label htmlFor="repair-list-search" className="sr-only">
            Buscar por folio, cliente, teléfono, IMEI, marca o modelo
          </label>

          <Search
            aria-hidden="true"
            className="pointer-events-none absolute left-3 top-3.5 size-4 text-slate-400"
          />

          <input
            id="repair-list-search"
            type="text"
            role="searchbox"
            name="q"
            value={search}
            onChange={(event) => handleSearchChange(event.target.value)}
            maxLength={120}
            autoComplete="off"
            placeholder="Buscar por folio, cliente, teléfono, IMEI, marca o modelo"
            className="h-11 w-full rounded-lg border border-slate-300 bg-white pl-9 pr-11 text-sm text-slate-950 outline-none placeholder:text-slate-400 focus:border-primary focus:ring-2 focus:ring-blue-100"
          />

          {search.length > 0 && (
            <button
              type="button"
              onClick={clearSearch}
              aria-label="Limpiar búsqueda"
              title="Limpiar búsqueda"
              className="absolute right-1.5 top-1.5 grid size-8 place-items-center rounded-md text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            >
              <X aria-hidden="true" className="size-4" />
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="submit"
            disabled={isPending}
            className="inline-flex h-11 items-center justify-center gap-2 rounded-lg bg-primary px-4 text-sm font-semibold text-white! transition hover:opacity-90 disabled:cursor-wait disabled:opacity-60"
          >
            {isPending && (
              <LoaderCircle
                aria-hidden="true"
                className="size-4 animate-spin"
              />
            )}
            Buscar
          </button>

          <label htmlFor="repair-list-sort" className="sr-only">
            Ordenar equipos
          </label>

          <select
            id="repair-list-sort"
            value={result.filters.sort}
            disabled={isPending}
            onChange={(event) =>
              applyFilters(
                normalizeRepairListFilters({
                  sort: event.target.value,
                }).sort,
              )
            }
            className="h-11 min-w-44 flex-1 rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-700 outline-none focus:border-primary focus:ring-2 focus:ring-blue-100 disabled:opacity-60"
          >
            {REPAIR_LIST_SORT_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={refreshList}
            disabled={isPending}
            aria-label="Actualizar listado"
            title="Actualizar listado"
            className="grid size-11 shrink-0 place-items-center rounded-lg border border-slate-300 text-slate-600 transition hover:bg-slate-50 disabled:opacity-60"
          >
            <RefreshCw
              aria-hidden="true"
              className={`size-4 ${isPending ? "animate-spin" : ""}`}
            />
          </button>
        </div>
      </form>

      {result.filters.search && (
        <div className="flex items-center justify-between gap-3 text-sm text-slate-500">
          <p>
            Resultados para{" "}
            <span className="font-medium text-slate-700">
              “{result.filters.search}”
            </span>
          </p>

          <button
            type="button"
            disabled={isPending}
            onClick={clearSearch}
            className="shrink-0 font-medium text-primary hover:underline disabled:opacity-60"
          >
            Limpiar búsqueda
          </button>
        </div>
      )}

      {result.status === "error" ? (
        <div
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 p-5 text-sm text-red-700"
        >
          <p>{result.message}</p>

          <button
            type="button"
            disabled={isPending}
            onClick={refreshList}
            className="mt-3 font-semibold underline disabled:opacity-60"
          >
            Reintentar
          </button>
        </div>
      ) : (
        <section
          aria-label="Listado de equipos"
          className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm"
        >
          <div className="overflow-x-auto">
            <table className="w-full min-w-[1000px] text-left text-sm">
              <caption className="sr-only">
                Folios de la sucursal con el estado global de cada equipo.
              </caption>

              <thead className="border-b border-slate-200 bg-slate-50 text-xs text-slate-500">
                <tr>
                  <th scope="col" className="px-5 py-4 font-medium">
                    Folio
                  </th>
                  <th scope="col" className="px-5 py-4 font-medium">
                    Cliente
                  </th>
                  <th scope="col" className="px-5 py-4 font-medium">
                    Equipo
                  </th>
                  <th scope="col" className="px-5 py-4 font-medium">
                    Categorías de reparación
                  </th>
                  <th scope="col" className="px-5 py-4 font-medium">
                    Estado global
                  </th>
                  <th scope="col" className="px-5 py-4 font-medium">
                    Última actualización
                  </th>
                  <th scope="col" className="px-5 py-4 font-medium">
                    <span className="sr-only">Acciones</span>
                  </th>
                </tr>
              </thead>

              <tbody className="divide-y divide-slate-200">
                {result.items.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-5 py-14 text-center">
                      <p className="font-semibold text-slate-900">
                        {result.filters.search
                          ? "Sin coincidencias"
                          : "Todavía no hay equipos registrados"}
                      </p>

                      <p className="mt-2 text-sm text-slate-500">
                        {result.filters.search
                          ? "Prueba con otro folio, cliente o equipo."
                          : "Los equipos aparecerán aquí después de registrar una recepción."}
                      </p>
                    </td>
                  </tr>
                ) : (
                  result.items.map((item) => {
                    const state = GLOBAL_FOLIO_STATES[item.state];

                    const equipmentName = item.model
                      .toLowerCase()
                      .startsWith(`${item.brand.toLowerCase()} `)
                      ? item.model
                      : `${item.brand} ${item.model}`;

                    return (
                      <tr
                        key={item.id}
                        className="align-top transition hover:bg-slate-50/60"
                      >
                        <td className="whitespace-nowrap px-5 py-4 font-mono font-semibold text-slate-900">
                          {item.folio}
                        </td>

                        <td className="px-5 py-4">
                          <p className="font-medium text-slate-900">
                            {item.customerName}
                          </p>

                          <p className="mt-1 text-xs text-slate-500">
                            {item.customerPhone}
                          </p>
                        </td>

                        <td className="px-5 py-4 text-slate-700">
                          {equipmentName}
                        </td>

                        <td className="px-5 py-4 text-slate-600">
                          {item.categories.join(", ") || "Sin categorías"}
                        </td>

                        <td className="px-5 py-4">
                          <span
                            className={`inline-flex whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-semibold ${state.className}`}
                          >
                            {state.label}
                          </span>
                        </td>

                        <td className="whitespace-nowrap px-5 py-4 text-xs text-slate-500">
                          <time dateTime={item.updatedAt}>
                            {formatDate(item.updatedAt)}
                          </time>
                        </td>

                        <td className="px-5 py-4 text-right">
                          <Link
                            href={`/empleado/reparaciones/${item.id}`}
                            aria-label={`Ver detalle de ${item.folio}`}
                            className="inline-flex whitespace-nowrap rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-primary transition hover:border-blue-200 hover:bg-blue-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                          >
                            Ver detalle
                          </Link>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          <footer className="flex flex-col gap-4 border-t border-slate-200 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-xs text-slate-500">
              {result.total === 0
                ? "0 resultados"
                : `Mostrando ${(result.filters.page - 1) * EMPLOYEE_REPAIRS_PAGE_SIZE + 1} a ${Math.min(result.filters.page * EMPLOYEE_REPAIRS_PAGE_SIZE, result.total)} de ${result.total} resultados`}
            </p>

            <nav
              aria-label="Páginas de equipos"
              className="flex items-center gap-1"
            >
              <button
                type="button"
                disabled={isPending || result.filters.page <= 1}
                onClick={() =>
                  navigate({
                    ...result.filters,
                    page: result.filters.page - 1,
                  })
                }
                aria-label="Página anterior"
                className="grid size-9 place-items-center rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
              >
                <ChevronLeft aria-hidden="true" className="size-4" />
              </button>

              {getRepairListPages(result.filters.page, result.pageCount).map(
                (page, index) =>
                  page === "gap" ? (
                    <span
                      key={`gap-${index}`}
                      className="px-1 text-slate-400"
                      aria-hidden="true"
                    >
                      …
                    </span>
                  ) : (
                    <button
                      key={page}
                      type="button"
                      disabled={isPending}
                      aria-current={
                        page === result.filters.page ? "page" : undefined
                      }
                      aria-label={`Página ${page}`}
                      onClick={() => navigate({ ...result.filters, page })}
                      className={`grid size-9 place-items-center rounded-lg border text-xs font-semibold transition disabled:opacity-60 ${
                        page === result.filters.page
                          ? "border-primary bg-primary text-white!"
                          : "border-slate-200 text-slate-600 hover:bg-slate-50"
                      }`}
                    >
                      {page}
                    </button>
                  ),
              )}

              <button
                type="button"
                disabled={isPending || result.filters.page >= result.pageCount}
                onClick={() =>
                  navigate({
                    ...result.filters,
                    page: result.filters.page + 1,
                  })
                }
                aria-label="Página siguiente"
                className="grid size-9 place-items-center rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
              >
                <ChevronRight aria-hidden="true" className="size-4" />
              </button>
            </nav>
          </footer>
        </section>
      )}
    </div>
  );
}
