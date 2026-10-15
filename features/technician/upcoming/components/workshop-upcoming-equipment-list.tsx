"use client";

import {
  Building2,
  UserRound,
  ChevronLeft,
  ChevronRight,
  LoaderCircle,
  RefreshCw,
  Search,
  X,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition, type FormEvent } from "react";

import { GLOBAL_FOLIO_STATES, getRepairListPages } from "@/features/employee/repairs/lib/repair-list";
import { WORKSHOP_TRANSFER_DESTINATION } from "@/features/employee/transfers/lib/transfer-confirmation";
import { formatTransferDate, getTransferEquipmentName } from "@/features/employee/transfers/lib/transfer-presentation";
import {
  WORKSHOP_RECEIVING_PAGE_SIZE,
  WORKSHOP_RECEIVING_SORT_OPTIONS,
  normalizeWorkshopReceivingFilters,
  type WorkshopIncomingEquipmentResult,
  type WorkshopReceivingFilters,
} from "@/features/technician/receiving/lib/workshop-receiving";
import { getWorkshopUpcomingHref } from "@/features/technician/upcoming/lib/upcoming-equipment";

type WorkshopUpcomingEquipmentListProps = { result: WorkshopIncomingEquipmentResult };

export function WorkshopUpcomingEquipmentList({ result }: WorkshopUpcomingEquipmentListProps) {
  const router = useRouter();
  const [search, setSearch] = useState(result.filters.search);
  const [isPending, startTransition] = useTransition();

  function navigate(filters: WorkshopReceivingFilters) {
    if (isPending) return;
    startTransition(() => {
      router.push(getWorkshopUpcomingHref(filters), { scroll: false });
    });
  }

  function applyFilters(sort = result.filters.sort) {
    const filters = normalizeWorkshopReceivingFilters({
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
          <label htmlFor="upcoming-list-search" className="sr-only">
            Buscar por folio, cliente, teléfono, IMEI, marca o modelo
          </label>

          <Search
            aria-hidden="true"
            className="pointer-events-none absolute left-3 top-3.5 size-4 text-slate-400"
          />

          <input
            id="upcoming-list-search"
            type="text"
            role="searchbox"
            name="q"
            value={search}
            disabled={isPending}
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

          <label htmlFor="upcoming-list-sort" className="sr-only">
            Ordenar equipos
          </label>

          <select
            id="upcoming-list-sort"
            value={result.filters.sort}
            disabled={isPending}
            onChange={(event) =>
              applyFilters(
                normalizeWorkshopReceivingFilters({
                  sort: event.target.value,
                }).sort,
              )
            }
            className="h-11 min-w-44 flex-1 rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-700 outline-none focus:border-primary focus:ring-2 focus:ring-blue-100 disabled:opacity-60"
          >
            {WORKSHOP_RECEIVING_SORT_OPTIONS.map((option) => (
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
          aria-label="Equipos en tránsito al taller"
          className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm"
        >
          <div className="flex items-center justify-between gap-3 border-b border-slate-200 px-5 py-4">
            <h2 className="text-sm font-semibold text-slate-700">En tránsito al taller</h2>
            <span className="text-xs text-slate-500">{result.total} {result.total === 1 ? "equipo" : "equipos"}</span>
          </div>
          <div className="min-h-64 divide-y divide-slate-200">
            {result.items.length === 0 ? (
              <div className="px-5 py-14 text-center">
                <p className="font-semibold text-slate-900">
                  {result.filters.search ? "Sin coincidencias" : "No hay equipos en tránsito al taller"}
                </p>
                <p className="mt-2 text-sm text-slate-500">
                  {result.filters.search
                    ? "Prueba con otro folio, cliente o equipo."
                    : "Los equipos aparecerán cuando una sucursal confirme su envío y permanecerán aquí hasta que se reciban en taller."}
                </p>
              </div>
            ) : result.items.map((item) => (
              <Link
                key={item.transferId}
                href={`/tecnico/proximos/${item.folioId}`}
                prefetch={false}
                aria-label={`Ver información del equipo ${item.folio}`}
                className="group block px-5 py-5 transition hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary"
              >
                <div className="grid gap-5 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)_240px]">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="font-mono text-sm font-bold text-slate-950">{item.folio}</p>
                      <span className={`rounded-md px-2 py-1 text-xs font-medium ${GLOBAL_FOLIO_STATES.en_transito.className}`}>
                        {GLOBAL_FOLIO_STATES.en_transito.label}
                      </span>
                    </div>
                    <p className="mt-2 break-words text-sm font-semibold text-slate-950">
                      {getTransferEquipmentName(item.brand, item.model)}
                    </p>
                    <p className="mt-2 flex items-start gap-2 text-xs text-slate-500">
                      <UserRound aria-hidden="true" className="size-4 shrink-0" />
                      <span className="break-words">{item.customerName} · {item.customerPhone}</span>
                    </p>
                    <p className="mt-3 text-xs text-slate-400">
                      Enviado: <time dateTime={item.sentAt}>{formatTransferDate(item.sentAt)}</time>
                    </p>
                  </div>
                  <div className="min-w-0 text-sm">
                    <p className="text-xs text-slate-400">Reparaciones</p>
                    <p className="mt-2 break-words text-slate-700">
                      {[...new Set(item.repairs.map((repair) => repair.repairTypeName))].join(", ") || "Sin reparaciones registradas"}
                    </p>
                    {item.problemDescription.trim() && (
                      <p className="mt-2 line-clamp-2 whitespace-pre-wrap break-words text-xs leading-5 text-slate-500">
                        {item.problemDescription}
                      </p>
                    )}
                  </div>
                  <div className="min-w-0 lg:text-right">
                    <p className="text-xs text-slate-400">Sucursal de origen</p>
                    <p className="mt-2 inline-flex items-start gap-2 text-sm text-slate-700">
                      <Building2 aria-hidden="true" className="size-4 shrink-0" />
                      <span className="break-words">{item.branchName}</span>
                    </p>
                    <p className="mt-2 text-xs text-slate-400">Destino: {WORKSHOP_TRANSFER_DESTINATION}</p>
                    <span className="mt-4 inline-flex items-center gap-1 rounded-lg border border-blue-200 px-3 py-2 text-xs font-semibold text-primary group-hover:bg-blue-50">
                      Ver más <ChevronRight aria-hidden="true" className="size-3.5" />
                    </span>
                  </div>
                </div>
              </Link>
            ))}
          </div>

          <footer className="flex flex-col gap-4 border-t border-slate-200 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-xs text-slate-500">
              {result.total === 0
                ? "0 resultados"
                : `Mostrando ${(result.filters.page - 1) * WORKSHOP_RECEIVING_PAGE_SIZE + 1} a ${Math.min(result.filters.page * WORKSHOP_RECEIVING_PAGE_SIZE, result.total)} de ${result.total} resultados`}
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
