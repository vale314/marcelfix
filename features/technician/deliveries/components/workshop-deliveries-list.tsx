"use client";

import { Building2, ChevronLeft, ChevronRight, LoaderCircle, RefreshCw, Search, Truck, UserRound, X } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition, type FormEvent } from "react";

import { GLOBAL_FOLIO_STATES, REPAIR_LIST_SORT_OPTIONS, getRepairListPages, normalizeRepairListFilters, type RepairListFilters } from "@/features/employee/repairs/lib/repair-list";
import { WorkshopReturnDialog } from "@/features/technician/deliveries/components/workshop-return-dialog";
import {
  WORKSHOP_DELIVERIES_PAGE_SIZE,
  getWorkshopDeliveriesHref,
  type WorkshopDeliveryItem,
  type WorkshopDeliveriesResult,
} from "@/features/technician/deliveries/lib/workshop-deliveries";
import { formatTransferDate, getTransferEquipmentName } from "@/features/employee/transfers/lib/transfer-presentation";

type WorkshopDeliveriesListProps = { result: WorkshopDeliveriesResult };

export function WorkshopDeliveriesList({ result }: WorkshopDeliveriesListProps) {
  const router = useRouter();
  const [batch, setBatch] = useState<WorkshopDeliveryItem[] | null>(null);
  const [isRefreshing, startRefresh] = useTransition();

  const listKey = JSON.stringify([
    result.filters,
    result.status,
    result.status === "success"
      ? result.items.map((item) => [item.id, item.updatedAt, item.branchId])
      : result.message,
  ]);

  function closeReviewAndRefresh() {
    setBatch(null);
    startRefresh(() => router.refresh());
  }

  return (
    <>
      <DeliveriesPanel
        key={listKey}
        result={result}
        disabled={batch !== null || isRefreshing}
        onReviewAction={setBatch}
      />
      {batch !== null && (
        <WorkshopReturnDialog
          items={batch}
          onCancelAction={() => setBatch(null)}
          onRefreshAction={closeReviewAndRefresh}
          onFinishAction={closeReviewAndRefresh}
        />
      )}
    </>
  );
}

function DeliveriesPanel({
  result,
  disabled,
  onReviewAction,
}: WorkshopDeliveriesListProps & {
  disabled: boolean;
  onReviewAction: (items: WorkshopDeliveryItem[]) => void;
}) {
  const router = useRouter();
  const [search, setSearch] = useState(result.filters.search);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [isPending, startTransition] = useTransition();
  const busy = disabled || isPending;
  const items = result.status === "success" ? result.items : [];
  const selected = items.filter((item) => selectedIds.includes(item.id));
  const allSelected = items.length > 0 && selected.length === items.length;

  function navigate(filters: RepairListFilters) {
    if (busy) return;
    setSelectedIds([]);
    startTransition(() => router.push(getWorkshopDeliveriesHref(filters), { scroll: false }));
  }

  function applyFilters(sort = result.filters.sort) {
    const filters = normalizeRepairListFilters({ ...result.filters, search, sort, page: 1 });
    setSearch(filters.search);
    navigate(filters);
  }

  function clearSearch() {
    setSearch("");
    navigate({ ...result.filters, search: "", page: 1 });
  }

  function refreshList() {
    if (busy) return;
    setSelectedIds([]);
    startTransition(() => router.refresh());
  }

  function submitSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    applyFilters();
  }

  function toggleItem(id: string) {
    if (busy) return;
    setSelectedIds((current) => current.includes(id) ? current.filter((value) => value !== id) : [...current, id]);
  }

  return (
    <div className="space-y-5" aria-busy={busy}>

      <form onSubmit={submitSearch} aria-label="Buscar y ordenar entregas" className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm xl:flex-row">
        <div className="relative min-w-0 flex-1">
          <label htmlFor="delivery-search" className="sr-only">Buscar por folio, cliente, teléfono, IMEI, marca o modelo</label>
          <Search aria-hidden="true" className="pointer-events-none absolute left-3 top-3.5 size-4 text-slate-400" />
          <input
            id="delivery-search"
            type="search"
            value={search}
            disabled={busy}
            onChange={(event) => setSearch(event.target.value)}
            maxLength={120}
            autoComplete="off"
            placeholder="Buscar por folio, cliente, teléfono, IMEI, marca o modelo"
            className="h-11 w-full rounded-lg border border-slate-300 pl-9 pr-10 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-blue-100 disabled:opacity-60"
          />
          {search && <button type="button" disabled={busy} onClick={clearSearch} aria-label="Limpiar búsqueda" className="absolute right-1.5 top-1.5 grid size-8 place-items-center rounded-md text-slate-400 hover:bg-slate-100"><X aria-hidden="true" className="size-4" /></button>}
        </div>
        <div className="flex flex-wrap gap-3">
          <button type="submit" disabled={busy} className="inline-flex h-11 items-center justify-center gap-2 rounded-lg bg-primary px-4 text-sm font-semibold text-white! disabled:opacity-60">
            {isPending && <LoaderCircle aria-hidden="true" className="size-4 animate-spin" />} Buscar
          </button>
          <label htmlFor="delivery-sort" className="sr-only">Ordenar equipos</label>
          <select id="delivery-sort" value={result.filters.sort} disabled={busy} onChange={(event) => applyFilters(normalizeRepairListFilters({ sort: event.target.value }).sort)} className="h-11 min-w-44 flex-1 rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-700 outline-none focus:border-primary disabled:opacity-60">
            {REPAIR_LIST_SORT_OPTIONS.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
          </select>
          <button type="button" disabled={busy} onClick={refreshList} aria-label="Actualizar listado" className="grid size-11 place-items-center rounded-lg border border-slate-300 text-slate-600 hover:bg-slate-50 disabled:opacity-60">
            <RefreshCw aria-hidden="true" className={`size-4 ${isPending ? "animate-spin" : ""}`} />
          </button>
        </div>
      </form>

      {result.filters.search && <p className="text-sm text-slate-500">Resultados para <span className="font-medium text-slate-700">“{result.filters.search}”</span></p>}

      {result.status === "error" ? (
        <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-5 text-sm text-red-700">
          <p>{result.message}</p>
          <button type="button" disabled={busy} onClick={refreshList} className="mt-3 font-semibold underline disabled:opacity-60">Reintentar</button>
        </div>
      ) : (
        <section aria-label="Equipos finalizados listos para enviar" className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-5 py-4 text-sm">
            <label className="inline-flex items-center gap-3 font-medium text-slate-700">
              <input
                type="checkbox"
                checked={allSelected}
                ref={(input) => { if (input) input.indeterminate = selected.length > 0 && !allSelected; }}
                disabled={busy || items.length === 0}
                onChange={() => setSelectedIds(allSelected ? [] : items.map((item) => item.id))}
                className="size-4 accent-primary"
              />
              Seleccionar todos en esta página
            </label>
            <span className="text-xs text-slate-500">{result.total} {result.total === 1 ? "equipo" : "equipos"}</span>
          </div>
          <div className="min-h-64 divide-y divide-slate-200">
            {items.length === 0 ? (
              <div className="px-5 py-14 text-center">
                <p className="font-semibold text-slate-900">{result.filters.search ? "Sin coincidencias" : "No hay equipos listos para enviar"}</p>
                <p className="mt-2 text-sm text-slate-500">{result.filters.search ? "Prueba con otro folio, cliente o equipo." : "Los equipos aparecerán cuando estén recibidos en taller y todas sus reparaciones estén cerradas."}</p>
              </div>
            ) : items.map((item) => (
              <article key={item.id} className="flex items-start gap-3 px-5 py-5 transition hover:bg-slate-50/60">
                <input type="checkbox" checked={selectedIds.includes(item.id)} onChange={() => toggleItem(item.id)} disabled={busy} aria-label={`Seleccionar ${item.folio}`} className="mt-1 size-4 shrink-0 accent-primary" />
                <div className="grid min-w-0 flex-1 gap-5 md:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)_minmax(0,1fr)]">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <Link href={`/tecnico/equipos/${item.id}`} prefetch={false} className="font-mono text-xs font-bold text-slate-900 hover:text-primary hover:underline">{item.folio}</Link>
                      <span className={`rounded px-2 py-0.5 text-xs font-medium ${GLOBAL_FOLIO_STATES.finalizado.className}`}>{GLOBAL_FOLIO_STATES.finalizado.label}</span>
                    </div>
                    <p className="mt-2 break-words text-sm font-semibold text-slate-900">{getTransferEquipmentName(item.brand, item.model)}</p>
                    <p className="mt-1 flex items-start gap-1.5 text-xs text-slate-500"><UserRound aria-hidden="true" className="size-3.5 shrink-0" /><span className="break-words">{item.customerName}</span></p>
                    <p className="mt-2 text-xs text-slate-500">{item.repairCount} {item.repairCount === 1 ? "reparación" : "reparaciones"}</p>
                  </div>
                  <div className="space-y-3 text-xs">
                    <p className="text-slate-400">Ingreso al taller <time className="mt-1 block text-slate-600" dateTime={item.receivedAt}>{formatTransferDate(item.receivedAt)}</time></p>
                    <p className="text-slate-400">Listo desde <time className="mt-1 block text-slate-600" dateTime={item.readyAt}>{formatTransferDate(item.readyAt)}</time></p>
                  </div>
                  <div className="md:text-right">
                    <p className="text-xs text-slate-400">Sucursal destino</p>
                    <p className="mt-1 flex items-center gap-1.5 text-sm text-slate-700 md:justify-end"><Building2 aria-hidden="true" className="size-4 shrink-0" /><span className="break-words">{item.branchName}</span></p>
                    <Link href={`/tecnico/equipos/${item.id}`} prefetch={false} className="mt-4 inline-flex rounded-lg border border-blue-200 px-3 py-2 text-xs font-semibold text-primary hover:bg-blue-50">Ver más</Link>
                  </div>
                </div>
              </article>
            ))}
          </div>
          <footer className="flex flex-col gap-3 border-t border-slate-200 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-xs text-slate-500">{result.total === 0 ? "0 resultados" : `Mostrando ${(result.filters.page - 1) * WORKSHOP_DELIVERIES_PAGE_SIZE + 1} a ${Math.min(result.filters.page * WORKSHOP_DELIVERIES_PAGE_SIZE, result.total)} de ${result.total} resultados`}</p>
            <nav aria-label="Páginas de entregas" className="flex items-center gap-1">
              <button type="button" disabled={busy || result.filters.page <= 1} onClick={() => navigate({ ...result.filters, page: result.filters.page - 1 })} aria-label="Página anterior" className="grid size-9 place-items-center rounded-lg border border-slate-200 text-slate-600 disabled:opacity-40"><ChevronLeft aria-hidden="true" className="size-4" /></button>
              {getRepairListPages(result.filters.page, result.pageCount).map((page, index) => page === "gap" ? (
                <span key={`gap-${index}`} aria-hidden="true" className="px-1 text-slate-400">…</span>
              ) : (
                <button key={page} type="button" disabled={busy} onClick={() => navigate({ ...result.filters, page })} aria-current={page === result.filters.page ? "page" : undefined} aria-label={`Página ${page}`} className={`grid size-9 place-items-center rounded-lg border text-xs font-semibold disabled:opacity-60 ${page === result.filters.page ? "border-primary bg-primary text-white!" : "border-slate-200 text-slate-600"}`}>{page}</button>
              ))}
              <button type="button" disabled={busy || result.filters.page >= result.pageCount} onClick={() => navigate({ ...result.filters, page: result.filters.page + 1 })} aria-label="Página siguiente" className="grid size-9 place-items-center rounded-lg border border-slate-200 text-slate-600 disabled:opacity-40"><ChevronRight aria-hidden="true" className="size-4" /></button>
            </nav>
          </footer>
        </section>
      )}

      {result.status === "success" && (
        <div className="sticky bottom-4 z-20 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-lg">
          <div className="flex items-center gap-3">
            <span className="grid size-10 place-items-center rounded-lg bg-blue-50 font-bold text-primary">{selected.length}</span>
            <div><p className="text-sm font-semibold text-slate-900">{selected.length === 1 ? "Equipo seleccionado" : "Equipos seleccionados"}</p><p className="mt-0.5 text-xs text-slate-500">Revisa el lote antes de confirmar el envío.</p></div>
          </div>
          <button type="button" disabled={busy || selected.length === 0} onClick={() => onReviewAction(selected)} className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-primary px-4 text-sm font-semibold text-white! hover:opacity-90 disabled:opacity-50">
            <Truck aria-hidden="true" className="size-4" /> Confirmar salida a sucursal
          </button>
        </div>
      )}
    </div>
  );
}
