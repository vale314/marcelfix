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
import Link from "next/link";

import {
  GLOBAL_FOLIO_STATES,
  WORKSHOP_EQUIPMENT_PAGE_SIZE,
  WORKSHOP_EQUIPMENT_SORT_OPTIONS,
  WORKSHOP_EQUIPMENT_STATE_OPTIONS,
  WORKSHOP_EQUIPMENT_REPAIR_OPTIONS,
  getWorkshopEquipmentListHref,
  getWorkshopEquipmentListPages,
  normalizeWorkshopEquipmentFilters,
  type WorkshopEquipmentFilters,
  type WorkshopEquipmentListResult,
} from "@/features/technician/equipment/lib/equipment-list";

type WorkshopEquipmentListProps = {
  result: WorkshopEquipmentListResult;
};

export function WorkshopEquipmentList({ result }: WorkshopEquipmentListProps) {
  const router = useRouter();
  const [search, setSearch] = useState(result.filters.search);
  const [isPending, startTransition] = useTransition();

  function navigate(filters: WorkshopEquipmentFilters) {
    startTransition(() => {
      router.push(getWorkshopEquipmentListHref(filters), {
        scroll: false,
      });
    });
  }

  function applyFilters(sort = result.filters.sort) {
    const filters = normalizeWorkshopEquipmentFilters({
      state: result.filters.state ?? undefined,
      repairState: result.filters.repairState ?? undefined,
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

  function handleSearchChange(value: string) {
    if (!value.trim()) {
      clearSearch();
      return;
    }

    setSearch(value);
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
        aria-label="Buscar y ordenar equipos del taller"
        className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm xl:flex-row"
      >
        <div className="relative min-w-0 flex-1">
          <label htmlFor="workshop-equipment-search" className="sr-only">
            Buscar por folio, marca o modelo del equipo
          </label>

          <Search
            aria-hidden="true"
            className="pointer-events-none absolute left-3 top-3.5 size-4 text-slate-400"
          />

          <input
            id="workshop-equipment-search"
            name="q"
            type="text"
            role="searchbox"
            value={search}
            onChange={(event) => handleSearchChange(event.target.value)}
            disabled={isPending}
            maxLength={120}
            autoComplete="off"
            placeholder="Buscar por folio o nombre del equipo"
            className="h-11 w-full rounded-lg border border-slate-300 bg-white pl-9 pr-11 text-sm text-slate-950 outline-none placeholder:text-slate-400 focus:border-primary focus:ring-2 focus:ring-blue-100 disabled:opacity-60"
          />

          {search.length > 0 && (
            <button
              type="button"
              onClick={clearSearch}
              disabled={isPending}
              aria-label="Limpiar búsqueda"
              className="absolute right-1.5 top-1.5 grid size-8 place-items-center rounded-md text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary disabled:opacity-60"
            >
              <X aria-hidden="true" className="size-4" />
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="submit"
            disabled={isPending}
            className="inline-flex h-11 items-center justify-center gap-2 rounded-lg bg-primary px-4 text-sm font-semibold text-white! transition hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 disabled:cursor-wait disabled:opacity-60"
          >
            {isPending && (
              <LoaderCircle
                aria-hidden="true"
                className="size-4 animate-spin"
              />
            )}
            Buscar
          </button>

          <label htmlFor="workshop-equipment-sort" className="sr-only">
            Ordenar equipos
          </label>

          <select
            id="workshop-equipment-sort"
            value={result.filters.sort}
            disabled={isPending}
            onChange={(event) =>
              applyFilters(
                normalizeWorkshopEquipmentFilters({
                  sort: event.target.value,
                }).sort,
              )
            }
            className="h-11 min-w-44 flex-1 rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-700 outline-none focus:border-primary focus:ring-2 focus:ring-blue-100 disabled:opacity-60"
          >
            {WORKSHOP_EQUIPMENT_SORT_OPTIONS.map((option) => (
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
            className="grid size-11 shrink-0 place-items-center rounded-lg border border-slate-300 text-slate-600 transition hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary disabled:opacity-60"
          >
            <RefreshCw
              aria-hidden="true"
              className={`size-4 ${isPending ? "animate-spin" : ""}`}
            />
          </button>
        </div>
      </form>

      <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4 sm:flex-row sm:flex-wrap sm:items-end">
        <div className="min-w-0 flex-1">
          <label htmlFor="workshop-equipment-state" className="mb-1.5 block text-xs font-medium text-slate-500">
            Estado del equipo
          </label>
          <select
            id="workshop-equipment-state"
            value={result.filters.state ?? ""}
            disabled={isPending}
            onChange={(event) => navigate(normalizeWorkshopEquipmentFilters({
              search,
              sort: result.filters.sort,
              state: event.target.value,
              repairState: result.filters.repairState ?? undefined,
              page: 1,
            }))}
            className="h-11 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-700 outline-none focus:border-primary focus:ring-2 focus:ring-blue-100 disabled:opacity-60"
          >
            <option value="">Todos los estados</option>
            {WORKSHOP_EQUIPMENT_STATE_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>{option.label}</option>
            ))}
          </select>
        </div>
        <div className="min-w-0 flex-1">
          <label htmlFor="workshop-equipment-repair-state" className="mb-1.5 block text-xs font-medium text-slate-500">
            Reparaciones del equipo
          </label>
          <select
            id="workshop-equipment-repair-state"
            value={result.filters.repairState ?? ""}
            disabled={isPending}
            onChange={(event) => navigate(normalizeWorkshopEquipmentFilters({
              search,
              sort: result.filters.sort,
              state: result.filters.state ?? undefined,
              repairState: event.target.value,
              page: 1,
            }))}
            className="h-11 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-700 outline-none focus:border-primary focus:ring-2 focus:ring-blue-100 disabled:opacity-60"
          >
            <option value="">Todas las reparaciones</option>
            {WORKSHOP_EQUIPMENT_REPAIR_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>{option.label}</option>
            ))}
          </select>
        </div>
        {(result.filters.state || result.filters.repairState) && (
          <button
            type="button"
            disabled={isPending}
            onClick={() => navigate(normalizeWorkshopEquipmentFilters({ search, sort: result.filters.sort }))}
            className="min-h-11 rounded-lg px-3 text-sm font-semibold text-primary hover:bg-blue-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary disabled:opacity-60"
          >
            Quitar filtros de estado
          </button>
        )}
        {result.filters.repairState && (
          <p className="w-full text-xs text-slate-500">
            Se muestran equipos con al menos una reparación que coincide. El total indica equipos, no reparaciones.
          </p>
        )}
      </div>

      {result.filters.search && (
        <div className="flex items-center justify-between gap-3 text-sm text-slate-500">
          <p className="min-w-0 break-words">
            Resultados para{" "}
            <span className="font-medium text-slate-700">
              “{result.filters.search}”
            </span>
          </p>

          <button
            type="button"
            onClick={clearSearch}
            disabled={isPending}
            className="shrink-0 rounded font-medium text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary disabled:opacity-60"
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
            onClick={refreshList}
            disabled={isPending}
            className="mt-3 rounded font-semibold underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-600 disabled:opacity-60"
          >
            Reintentar
          </button>
        </div>
      ) : (
        <section
          aria-labelledby="workshop-equipment-list-title"
          className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm"
        >
          <div className="border-b border-slate-200 px-5 py-4">
            <h2
              id="workshop-equipment-list-title"
              className="text-base font-semibold text-slate-950"
            >
              Equipos en el taller
            </h2>

            <p className="mt-2 inline-flex rounded-full bg-blue-50 px-2.5 py-1 text-xs font-semibold text-primary">
              {result.total} {result.total === 1 ? "equipo" : "equipos"}
            </p>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-left text-sm">
              <caption className="sr-only">
                Equipos recibidos que permanecen en el taller y su estado
                global.
              </caption>

              <thead className="border-b border-slate-200 bg-slate-50 text-xs text-slate-500">
                <tr>
                  <th scope="col" className="px-5 py-4 font-medium">
                    Folio
                  </th>
                  <th scope="col" className="px-5 py-4 font-medium">
                    Equipo
                  </th>
                  <th scope="col" className="px-5 py-4 font-medium">
                    Estado
                  </th>
                  <th scope="col" className="px-5 py-4 text-right font-medium">
                    Acción
                  </th>
                </tr>
              </thead>

              <tbody className="divide-y divide-slate-200">
                {result.items.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="px-5 py-14 text-center">
                      <p className="font-semibold text-slate-900">
                        {result.filters.search || result.filters.state || result.filters.repairState
                          ? "Sin coincidencias"
                          : "No hay equipos en el taller"}
                      </p>

                      <p className="mt-2 text-sm text-slate-500">
                        {result.filters.search || result.filters.state || result.filters.repairState
                          ? "Prueba con otro folio, marca o modelo, o cambia los filtros de estado."
                          : "Los equipos aparecerán después de confirmar su recepción en el taller."}
                      </p>
                    </td>
                  </tr>
                ) : (
                  result.items.map((item) => {
                    const state = GLOBAL_FOLIO_STATES[item.state];

                    return (
                      <tr
                        key={item.id}
                        className="align-middle transition hover:bg-slate-50/60"
                      >
                        <td className="whitespace-nowrap px-5 py-4 font-mono font-semibold text-slate-900">
                          {item.folio}
                        </td>

                        <td className="px-5 py-4 text-slate-700">
                          {item.equipmentName}
                        </td>

                        <td className="px-5 py-4">
                          <span
                            className={`inline-flex whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-semibold ${state.className}`}
                          >
                            {state.label}
                          </span>
                        </td>

                        <td className="px-5 py-4 text-right">
                          <Link
                            href={`/tecnico/equipos/${item.id}`}
                            prefetch={false}
                            aria-label={`Ver más de ${item.folio}`}
                            className="inline-flex whitespace-nowrap rounded-lg border border-blue-200 bg-blue-50 px-3 py-2 text-xs font-semibold text-primary transition hover:bg-blue-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
                          >
                            Ver más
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
                : `Mostrando ${(result.filters.page - 1) * WORKSHOP_EQUIPMENT_PAGE_SIZE + 1} a ${Math.min(result.filters.page * WORKSHOP_EQUIPMENT_PAGE_SIZE, result.total)} de ${result.total} resultados`}
            </p>

            <nav
              aria-label="Páginas de equipos del taller"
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
                className="grid size-9 place-items-center rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary disabled:cursor-not-allowed disabled:opacity-40"
              >
                <ChevronLeft aria-hidden="true" className="size-4" />
              </button>

              {getWorkshopEquipmentListPages(
                result.filters.page,
                result.pageCount,
              ).map((page, index) =>
                page === "gap" ? (
                  <span
                    key={`gap-${index}`}
                    aria-hidden="true"
                    className="px-1 text-slate-400"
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
                    className={`grid size-9 place-items-center rounded-lg border text-xs font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary disabled:opacity-60 ${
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
                className="grid size-9 place-items-center rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary disabled:cursor-not-allowed disabled:opacity-40"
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
