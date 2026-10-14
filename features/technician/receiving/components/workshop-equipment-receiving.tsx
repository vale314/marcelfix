"use client";

import { ChevronLeft, ChevronRight, LoaderCircle, QrCode, RefreshCw, Search, Truck, X } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState, useTransition, type FormEvent } from "react";

import { getRepairListPages } from "@/features/employee/repairs/lib/repair-list";
import { formatTransferDate, getTransferEquipmentName } from "@/features/employee/transfers/lib/transfer-presentation";
import { lookupWorkshopIncomingEquipment } from "@/features/technician/receiving/actions/lookup-workshop-incoming-equipment";
import { WorkshopReceiptDialog } from "@/features/technician/receiving/components/workshop-receipt-dialog";
import { WorkshopReceiptScanner } from "@/features/technician/receiving/components/workshop-receipt-scanner";
import {
  WORKSHOP_RECEIVING_PAGE_SIZE,
  WORKSHOP_RECEIVING_SORT_OPTIONS,
  getWorkshopReceivingHref,
  normalizeWorkshopReceivingFilters,
  normalizeWorkshopScannedFolio,
  type WorkshopIncomingEquipment,
  type WorkshopIncomingEquipmentResult,
  type WorkshopReceivingFilters,
} from "@/features/technician/receiving/lib/workshop-receiving";

type WorkshopEquipmentReceivingProps = { result: WorkshopIncomingEquipmentResult };

export function WorkshopEquipmentReceiving({ result }: WorkshopEquipmentReceivingProps) {
  const router = useRouter();
  const lookupLock = useRef(false);
  const folioInputRef = useRef<HTMLInputElement>(null);
  const focusFolioRequested = useRef(false);
  const [folio, setFolio] = useState("");
  const [selected, setSelected] = useState<WorkshopIncomingEquipment | null>(null);
  const [scannerOpen, setScannerOpen] = useState(false);
  const [isLookingUp, setIsLookingUp] = useState(false);
  const [lookupError, setLookupError] = useState<{ message: string; sessionExpired: boolean } | null>(null);
  const [isRefreshing, startRefresh] = useTransition();

  const locateEquipment = useCallback(async (value: string) => {
    if (lookupLock.current) return;
    const normalized = normalizeWorkshopScannedFolio(value);
    if (!normalized) {
      setLookupError({ message: "Ingresa o escanea un folio válido, por ejemplo MF-00001.", sessionExpired: false });
      return;
    }
    lookupLock.current = true;
    setIsLookingUp(true);
    setLookupError(null);
    try {
      const lookup = await lookupWorkshopIncomingEquipment(normalized);
      if (lookup.status === "success") {
        setFolio(lookup.equipment.folio);
        setSelected(lookup.equipment);
      } else {
        setLookupError({ message: lookup.message, sessionExpired: lookup.sessionExpired });
      }
    } catch {
      setLookupError({ message: "No fue posible consultar el folio. Inténtalo nuevamente.", sessionExpired: false });
    } finally {
      lookupLock.current = false;
      focusFolioRequested.current = true;
      setIsLookingUp(false);
    }
  }, []);

  const handleDetected = useCallback((value: string) => {
    setScannerOpen(false);
    void locateEquipment(value);
  }, [locateEquipment]);

  function closeAndRefresh() {
    setFolio("");
    focusFolioRequested.current = true;
    setSelected(null);
    startRefresh(() => router.refresh());
  }

  const busy = isLookingUp || isRefreshing || scannerOpen || selected !== null;
  useEffect(() => {
    if (!busy && focusFolioRequested.current) {
      focusFolioRequested.current = false;
      folioInputRef.current?.focus();
      folioInputRef.current?.select();
    }
  }, [busy]);
  // Solo se reinicia la tabla: la confirmación sobrevive al cambio de página/lista.
  const panelKey = JSON.stringify([
    result.filters,
    result.status,
    result.status === "success" ? result.items.map((item) => item.transferId) : result.message,
  ]);

  return (
    <div className="space-y-7">
      <section aria-label="Identificar el equipo" className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
        <div className="flex items-start gap-4">
          <div className="grid size-12 shrink-0 place-items-center rounded-xl bg-blue-50 text-primary"><QrCode aria-hidden="true" className="size-6" /></div>
          <div><h2 className="text-lg font-bold text-slate-950">Escanear código QR</h2><p className="mt-1 text-sm leading-6 text-slate-500">Escanea el QR o código de barras del manifiesto para encontrar el equipo que vas a recibir.</p></div>
        </div>
        <button type="button" disabled={busy} onClick={() => { setLookupError(null); setScannerOpen(true); }} className="mt-5 inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-lg bg-primary px-4 text-sm font-semibold text-white! hover:opacity-90 disabled:opacity-60"><QrCode aria-hidden="true" className="size-5" /> Escanear QR</button>
        <form onSubmit={(event) => { event.preventDefault(); if (!busy) void locateEquipment(folio); }} className="mt-5 flex flex-col gap-3 sm:flex-row sm:items-end">
          <div className="min-w-0 flex-1">
            <label htmlFor="workshop-receiving-folio" className="text-sm font-medium text-slate-700">Folio o lector de códigos</label>
            <input ref={folioInputRef} id="workshop-receiving-folio" type="text" value={folio} onChange={(event) => setFolio(event.target.value)} disabled={busy} maxLength={128} autoComplete="off" autoCapitalize="characters" spellCheck={false} placeholder="MF-00001" className="mt-2 h-11 w-full rounded-lg border border-slate-300 px-3 font-mono text-sm outline-none focus:border-primary focus:ring-2 focus:ring-blue-100 disabled:bg-slate-50" />
          </div>
          <button type="submit" disabled={busy || !folio.trim()} className="inline-flex h-11 items-center justify-center gap-2 rounded-lg border border-slate-300 px-5 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60">{isLookingUp ? <LoaderCircle aria-hidden="true" className="size-4 animate-spin" /> : <Search aria-hidden="true" className="size-4" />}{isLookingUp ? "Buscando..." : "Buscar folio"}</button>
        </form>
        <p className="mt-2 text-xs text-slate-500">Escribe el folio o enfoca este campo y escanéalo con tu lector. Presiona Enter para buscar.</p>
        {isLookingUp && <p role="status" className="mt-3 text-sm text-slate-500">Consultando el envío del equipo...</p>}
        {lookupError && <div role="alert" className="mt-4 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700"><p>{lookupError.message}</p>{lookupError.sessionExpired && <Link href="/tecnico/login" className="mt-2 inline-block font-semibold underline">Iniciar sesión del taller</Link>}</div>}
      </section>

      <IncomingEquipmentPanel key={panelKey} result={result} disabled={busy} onReview={(value) => { void locateEquipment(value); }} />
      {scannerOpen && <WorkshopReceiptScanner onDetected={handleDetected} onClose={() => setScannerOpen(false)} />}
      {selected && <WorkshopReceiptDialog key={selected.transferId} equipment={selected} onCancel={() => setSelected(null)} onRefresh={closeAndRefresh} onFinish={closeAndRefresh} />}
    </div>
  );
}

function IncomingEquipmentPanel({ result, disabled, onReview }: WorkshopEquipmentReceivingProps & { disabled: boolean; onReview: (folio: string) => void }) {
  const router = useRouter();
  const [search, setSearch] = useState(result.filters.search);
  const [isPending, startTransition] = useTransition();
  const busy = disabled || isPending;
  const items = result.status === "success" ? result.items : [];

  function navigate(filters: WorkshopReceivingFilters) {
    if (busy) return;
    startTransition(() => router.push(getWorkshopReceivingHref(filters), { scroll: false }));
  }
  function applyFilters(sort = result.filters.sort) {
    const filters = normalizeWorkshopReceivingFilters({ search, sort, page: 1 });
    setSearch(filters.search);
    navigate(filters);
  }
  function submitSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    applyFilters();
  }
  function refresh() {
    if (!busy) startTransition(() => router.refresh());
  }

  return (
    <section aria-labelledby="workshop-incoming-title" aria-busy={busy} className="space-y-4">
      <div><div className="flex items-center gap-2"><h2 id="workshop-incoming-title" className="text-lg font-bold text-slate-950">Equipos por recibir</h2>{result.status === "success" && <span className="rounded-full bg-blue-50 px-2.5 py-0.5 text-xs font-semibold text-primary">{result.total}</span>}</div><p className="mt-1 text-sm text-slate-500">Equipos enviados desde las sucursales que están en tránsito hacia el taller.</p></div>
      <form onSubmit={submitSearch} className="flex flex-col gap-3 lg:flex-row" aria-label="Buscar equipos por recibir">
        <div className="relative min-w-0 flex-1">
          <label htmlFor="workshop-incoming-search" className="sr-only">Buscar por cliente, teléfono, folio o equipo</label>
          <Search aria-hidden="true" className="pointer-events-none absolute left-3 top-3.5 size-4 text-slate-400" />
          <input id="workshop-incoming-search" type="search" value={search} onChange={(event) => setSearch(event.target.value)} disabled={busy} maxLength={120} autoComplete="off" placeholder="Buscar por cliente, teléfono, folio o equipo" className="h-11 w-full rounded-lg border border-slate-300 bg-white pl-9 pr-10 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-blue-100 disabled:opacity-60" />
          {search && <button type="button" disabled={busy} aria-label="Limpiar búsqueda" onClick={() => { setSearch(""); navigate({ ...result.filters, search: "", page: 1 }); }} className="absolute right-1.5 top-1.5 grid size-8 place-items-center rounded-md text-slate-400 hover:bg-slate-100"><X aria-hidden="true" className="size-4" /></button>}
        </div>
        <div className="flex flex-wrap gap-3">
          <button type="submit" disabled={busy} className="inline-flex h-11 items-center justify-center gap-2 rounded-lg bg-primary px-4 text-sm font-semibold text-white! disabled:opacity-60">{isPending && <LoaderCircle aria-hidden="true" className="size-4 animate-spin" />} Buscar</button>
          <label htmlFor="workshop-incoming-sort" className="sr-only">Ordenar envíos</label>
          <select id="workshop-incoming-sort" value={result.filters.sort} onChange={(event) => applyFilters(event.target.value === "oldest" ? "oldest" : "newest")} disabled={busy} className="h-11 min-w-44 flex-1 rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-700 outline-none focus:border-primary disabled:opacity-60">{WORKSHOP_RECEIVING_SORT_OPTIONS.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}</select>
          <button type="button" disabled={busy} onClick={refresh} aria-label="Actualizar equipos por recibir" className="grid size-11 place-items-center rounded-lg border border-slate-300 bg-white text-slate-600 hover:bg-slate-50 disabled:opacity-60"><RefreshCw aria-hidden="true" className={`size-4 ${isPending ? "animate-spin" : ""}`} /></button>
        </div>
      </form>
      {result.filters.search && <p className="text-sm text-slate-500">Resultados para <span className="font-medium text-slate-700">“{result.filters.search}”</span></p>}

      {result.status === "error" ? (
        <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-5 text-sm text-red-700"><p>{result.message}</p><button type="button" disabled={busy} onClick={refresh} className="mt-3 font-semibold underline disabled:opacity-60">Reintentar</button></div>
      ) : items.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white px-6 py-12 text-center"><Truck aria-hidden="true" className="mx-auto size-9 text-slate-300" /><h3 className="mt-4 font-semibold text-slate-900">{result.filters.search ? "No se encontraron equipos" : "No hay equipos por recibir"}</h3><p className="mt-2 text-sm text-slate-500">{result.filters.search ? "Prueba con otro folio, cliente o equipo." : "Los equipos aparecerán aquí cuando la sucursal confirme su envío al taller."}</p></div>
      ) : (
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[1050px] text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs text-slate-500"><tr>{["Folio", "Cliente", "Equipo", "Sucursal de origen", "Reparaciones", "Fecha de envío", "Estado", "Acción"].map((label) => <th key={label} scope="col" className="px-4 py-3 font-semibold">{label}</th>)}</tr></thead>
              <tbody className="divide-y divide-slate-100">
                {items.map((item) => (
                  <tr key={item.transferId} className="hover:bg-slate-50/60">
                    <td className="whitespace-nowrap px-4 py-4 font-mono text-xs font-semibold text-slate-900">{item.folio}</td>
                    <td className="px-4 py-4"><p className="font-medium text-slate-900">{item.customerName}</p><p className="mt-1 text-xs text-slate-500">{item.customerPhone}</p></td>
                    <td className="px-4 py-4 font-medium text-slate-700">{getTransferEquipmentName(item.brand, item.model)}</td>
                    <td className="px-4 py-4 text-slate-600">{item.branchName}</td>
                    <td className="px-4 py-4"><span className="inline-flex min-w-7 items-center justify-center rounded-full bg-slate-100 px-2 py-1 text-xs font-semibold text-slate-600">{item.repairs.length}</span></td>
                    <td className="whitespace-nowrap px-4 py-4 text-xs text-slate-500">{formatTransferDate(item.sentAt)}</td>
                    <td className="whitespace-nowrap px-4 py-4"><span className="rounded-full bg-violet-50 px-2.5 py-1 text-xs font-semibold text-violet-700">En tránsito</span></td>
                    <td className="whitespace-nowrap px-4 py-4"><button type="button" disabled={busy} onClick={() => onReview(item.folio)} aria-label={`Revisar equipo ${item.folio}`} className="min-h-9 rounded-lg border border-blue-200 px-3 text-xs font-semibold text-primary hover:bg-blue-50 disabled:opacity-60">Ver más</button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 px-4 py-4">
            <p className="text-xs text-slate-500">Mostrando {(result.filters.page - 1) * WORKSHOP_RECEIVING_PAGE_SIZE + 1}–{Math.min(result.filters.page * WORKSHOP_RECEIVING_PAGE_SIZE, result.total)} de {result.total} equipos</p>
            <nav aria-label="Páginas de equipos por recibir" className="flex items-center gap-1">
              <button type="button" disabled={busy || result.filters.page <= 1} onClick={() => navigate({ ...result.filters, page: result.filters.page - 1 })} aria-label="Página anterior" className="grid size-9 place-items-center rounded-lg border border-slate-200 text-slate-600 disabled:opacity-40"><ChevronLeft aria-hidden="true" className="size-4" /></button>
              {getRepairListPages(result.filters.page, result.pageCount).map((page, index) => page === "gap" ? <span key={`gap-${index}`} className="px-2 text-slate-400">…</span> : <button key={page} type="button" disabled={busy} onClick={() => navigate({ ...result.filters, page })} aria-current={result.filters.page === page ? "page" : undefined} className={`grid size-9 place-items-center rounded-lg text-xs font-semibold disabled:opacity-60 ${result.filters.page === page ? "bg-primary text-white!" : "border border-slate-200 text-slate-600 hover:bg-slate-50"}`}>{page}</button>)}
              <button type="button" disabled={busy || result.filters.page >= result.pageCount} onClick={() => navigate({ ...result.filters, page: result.filters.page + 1 })} aria-label="Página siguiente" className="grid size-9 place-items-center rounded-lg border border-slate-200 text-slate-600 disabled:opacity-40"><ChevronRight aria-hidden="true" className="size-4" /></button>
            </nav>
          </footer>
        </div>
      )}
    </section>
  );
}
