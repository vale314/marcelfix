"use client";

import { Building2, ChevronLeft, ChevronRight, LoaderCircle, RefreshCw, Search, Truck, UserRound, X } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition, type FormEvent } from "react";

import { GLOBAL_FOLIO_STATES, REPAIR_LIST_SORT_OPTIONS, getRepairListPages } from "@/features/employee/repairs/lib/repair-list";
import { WorkshopTransferDialog } from "@/features/employee/transfers/components/workshop-transfer-dialog";
import {
  EMPLOYEE_TRANSFERS_PAGE_SIZE,
  TRANSFER_LIST_TABS,
  getTransferListHref,
  normalizeTransferListFilters,
  type EmployeeTransferListItem,
  type EmployeeTransferListResult,
  type TransferListFilters,
} from "@/features/employee/transfers/lib/transfer-list";
import { formatTransferDate, getTransferEquipmentName } from "@/features/employee/transfers/lib/transfer-presentation";

type EmployeeTransfersListProps = { result: EmployeeTransferListResult };

export function EmployeeTransfersList({ result }: EmployeeTransfersListProps) {
  const router = useRouter();
  const [batch, setBatch] = useState<EmployeeTransferListItem[] | null>(null);
  const [isRefreshing, startRefresh] = useTransition();

  const listKey = JSON.stringify([
    result.filters,
    result.status,
    result.status === "success"
      ? result.items.map((item) => [item.id, item.updatedAt, item.movement?.id])
      : result.message,
  ]);

  function closeReviewAndRefresh() {
    setBatch(null);
    startRefresh(() => router.refresh());
  }

  return (
    <>
      <TransfersPanel
        key={listKey}
        result={result}
        disabled={batch !== null || isRefreshing}
        onReview={setBatch}
      />
      {batch !== null && (
        <WorkshopTransferDialog
          items={batch}
          onCancel={() => setBatch(null)}
          onRefresh={closeReviewAndRefresh}
          onFinish={closeReviewAndRefresh}
        />
      )}
    </>
  );
}

function TransfersPanel({
  result,
  disabled,
  onReview,
}: EmployeeTransfersListProps & {
  disabled: boolean;
  onReview: (items: EmployeeTransferListItem[]) => void;
}) {
  const router = useRouter();
  const [search, setSearch] = useState(result.filters.search);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [isPending, startTransition] = useTransition();
  const busy = disabled || isPending;
  const pendingTab = result.filters.tab === "pending";
  const items = result.status === "success" ? result.items : [];
  const selected = pendingTab ? items.filter((item) => selectedIds.includes(item.id)) : [];
  const allSelected = items.length > 0 && selected.length === items.length;

  function navigate(filters: TransferListFilters) {
    if (busy) return;
    setSelectedIds([]);
    startTransition(() => router.push(getTransferListHref(filters), { scroll: false }));
  }

  function applyFilters(sort = result.filters.sort) {
    const filters = normalizeTransferListFilters({ ...result.filters, search, sort, page: 1 });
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

  const emptyDescriptions = {
    pending: "Los equipos aparecerán cuando tengan las cotizaciones resueltas y el anticipo requerido.",
    transit: "Los envíos aparecerán aquí hasta que se confirme su recepción.",
    workshop: "Los equipos aparecerán cuando el taller confirme su recepción.",
  };

  return (
    <div className="space-y-5" aria-busy={busy}>
      <nav aria-label="Estado de los traslados" className="flex gap-1 overflow-x-auto border-b border-slate-200">
        {TRANSFER_LIST_TABS.map((tab) => (
          <button
            key={tab.value}
            type="button"
            disabled={busy}
            aria-current={result.filters.tab === tab.value ? "page" : undefined}
            onClick={() => navigate({ ...result.filters, tab: tab.value, page: 1 })}
            className={`inline-flex shrink-0 items-center gap-2 border-b-2 px-4 py-3 text-sm font-semibold transition disabled:opacity-60 ${result.filters.tab === tab.value ? "border-primary text-primary" : "border-transparent text-slate-500 hover:text-slate-900"}`}
          >
            {tab.label}
            {result.status === "success" && <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs text-slate-600">{result.counts[tab.value]}</span>}
          </button>
        ))}
      </nav>

      <form onSubmit={submitSearch} aria-label="Buscar y ordenar traslados" className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm xl:flex-row">
        <div className="relative min-w-0 flex-1">
          <label htmlFor="transfer-search" className="sr-only">Buscar por folio, cliente, teléfono, IMEI, marca o modelo</label>
          <Search aria-hidden="true" className="pointer-events-none absolute left-3 top-3.5 size-4 text-slate-400" />
          <input
            id="transfer-search"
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
          <label htmlFor="transfer-sort" className="sr-only">Ordenar equipos</label>
          <select id="transfer-sort" value={result.filters.sort} disabled={busy} onChange={(event) => applyFilters(normalizeTransferListFilters({ sort: event.target.value }).sort)} className="h-11 min-w-44 flex-1 rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-700 outline-none focus:border-primary disabled:opacity-60">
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
        <section aria-label="Equipos de la sucursal" className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-5 py-4 text-sm">
            {pendingTab ? (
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
            ) : <span className="font-semibold text-slate-700">{TRANSFER_LIST_TABS.find((tab) => tab.value === result.filters.tab)?.label}</span>}
            <span className="text-xs text-slate-500">{result.total} {result.total === 1 ? "equipo" : "equipos"}</span>
          </div>
          <div className="min-h-64 divide-y divide-slate-200">
            {items.length === 0 ? (
              <div className="px-5 py-14 text-center">
                <p className="font-semibold text-slate-900">{result.filters.search ? "Sin coincidencias" : "No hay equipos en esta pestaña"}</p>
                <p className="mt-2 text-sm text-slate-500">{result.filters.search ? "Prueba con otro folio, cliente o equipo." : emptyDescriptions[result.filters.tab]}</p>
              </div>
            ) : items.map((item) => {
              const badge = pendingTab
                ? { label: "Pendiente de envío", className: "bg-slate-100 text-slate-600" }
                : result.filters.tab === "transit"
                  ? { label: item.movement?.direction === "taller_a_sucursal" ? "Rumbo a sucursal" : "Rumbo al taller", className: "bg-violet-50 text-violet-700" }
                  : GLOBAL_FOLIO_STATES[item.state];

              return (
                <article key={item.id} className="flex items-start gap-3 px-5 py-5 transition hover:bg-slate-50/60">
                  {pendingTab && <input type="checkbox" checked={selectedIds.includes(item.id)} onChange={() => toggleItem(item.id)} disabled={busy} aria-label={`Seleccionar ${item.folio}`} className="mt-1 size-4 shrink-0 accent-primary" />}
                  <div className="grid min-w-0 flex-1 gap-4 md:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)_minmax(0,1fr)]">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <Link href={`/empleado/reparaciones/${item.id}`} className="font-mono text-xs font-bold text-slate-900 hover:text-primary hover:underline">{item.folio}</Link>
                        <span className={`rounded px-2 py-0.5 text-xs font-medium ${badge.className}`}>{badge.label}</span>
                      </div>
                      <p className="mt-2 break-words text-sm font-semibold text-slate-900">{getTransferEquipmentName(item.brand, item.model)}</p>
                      <p className="mt-1 flex items-start gap-1.5 text-xs text-slate-500"><UserRound aria-hidden="true" className="size-3.5 shrink-0" />{item.customerName}</p>
                      {!pendingTab && item.movement && <p className="mt-2 text-xs text-slate-400">{result.filters.tab === "workshop" ? "Recibido: " : "Enviado: "}{formatTransferDate(item.movement.receivedAt ?? item.movement.sentAt)}</p>}
                    </div>
                    <div><p className="text-xs text-slate-400">Motivo</p><p className="mt-1 text-sm text-slate-700">{item.categories.join(", ") || "Sin categorías"}</p></div>
                    <div className="md:text-right">
                      <p className="text-xs text-slate-400">Destino</p>
                      <p className="mt-1 flex items-center gap-1.5 text-sm text-slate-700 md:justify-end"><Building2 aria-hidden="true" className="size-4 shrink-0" />{item.destinationName}</p>
                      {!pendingTab && <p className="mt-1 text-xs text-slate-400">Desde {item.originName}</p>}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
          <footer className="flex flex-col gap-3 border-t border-slate-200 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-xs text-slate-500">{result.total === 0 ? "0 resultados" : `Mostrando ${(result.filters.page - 1) * EMPLOYEE_TRANSFERS_PAGE_SIZE + 1} a ${Math.min(result.filters.page * EMPLOYEE_TRANSFERS_PAGE_SIZE, result.total)} de ${result.total} resultados`}</p>
            <nav aria-label="Páginas de traslados" className="flex items-center gap-1">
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

      {pendingTab && result.status === "success" && (
        <div className="sticky bottom-4 z-20 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-lg">
          <div className="flex items-center gap-3">
            <span className="grid size-10 place-items-center rounded-lg bg-blue-50 font-bold text-primary">{selected.length}</span>
            <div><p className="text-sm font-semibold text-slate-900">{selected.length === 1 ? "Equipo seleccionado" : "Equipos seleccionados"}</p><p className="mt-0.5 text-xs text-slate-500">Revisa el lote antes de confirmar el envío.</p></div>
          </div>
          <button type="button" disabled={busy || selected.length === 0} onClick={() => onReview(selected)} className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-primary px-4 text-sm font-semibold text-white! hover:opacity-90 disabled:opacity-50">
            <Truck aria-hidden="true" className="size-4" /> Confirmar envío al taller
          </button>
        </div>
      )}
    </div>
  );
}
