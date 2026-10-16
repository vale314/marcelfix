"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowUpRight, CheckCircle2, CreditCard, PackageCheck, QrCode, RotateCw, Search, Truck } from "lucide-react";
import { useCallback, useRef, useState } from "react";

import { lookupBranchIncomingFolio } from "@/features/employee/deliveries/actions/customer-delivery-actions";
import { customerDeliveryListHref, deliverySectionHref, type CustomerDeliveryListResult, type DeliveryTotals } from "@/features/employee/deliveries/lib/customer-deliveries";
import { getRepairListPages } from "@/features/employee/repairs/lib/repair-list";
import { folioMoney } from "@/features/employee/repairs/lib/folio-quotation-presentation";
import { formatTransferDate } from "@/features/employee/transfers/lib/transfer-presentation";
import { WorkshopReceiptScanner } from "@/features/technician/receiving/components/workshop-receipt-scanner";

export function DeliveryPaymentBadge({ totals }: { totals: DeliveryTotals }) {
  return <span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${!totals.confirmed ? "bg-red-50 text-red-700" : totals.balanceCents > 0 ? "bg-orange-50 text-orange-700" : "bg-emerald-50 text-emerald-700"}`}>
    {!totals.confirmed ? "Revisar presupuesto" : totals.balanceCents > 0 ? "Pendiente de liquidar" : totals.creditCents > 0 ? "Saldo a favor" : "Liquidado"}
  </span>;
}

export function CustomerDeliveryList({ result }: { result: CustomerDeliveryListResult }) {
  const router = useRouter();
  const [scanning, setScanning] = useState(false);
  const [lookingUp, setLookingUp] = useState(false);
  const [lookupMessage, setLookupMessage] = useState("");
  const lookupPending = useRef(false);
  const lookup = useCallback(async (folio: string) => {
    if (lookupPending.current) return;
    lookupPending.current = true; setLookingUp(true); setScanning(false); setLookupMessage("");
    try {
      const found = await lookupBranchIncomingFolio(folio);
      if (found.status === "success") router.push(`/empleado/recibir-equipo/${found.folioId}`);
      else if (found.sessionExpired) router.push("/empleado/login");
      else setLookupMessage(found.message);
    } catch { setLookupMessage("No fue posible consultar el folio. Inténtalo nuevamente."); }
    finally { lookupPending.current = false; setLookingUp(false); }
  }, [router]);
  const { filters, section } = result;
  const receiving = section === "receipt";
  const href = deliverySectionHref(section);
  return (
    <div className="space-y-6">
      {!receiving && result.status === "success" && result.counts && <div className="grid gap-4 sm:grid-cols-3">
        {[{ label: "Listos para entregar", value: result.counts.ready, icon: PackageCheck, color: "bg-blue-50 text-blue-700" },
          { label: "Entregados hoy", value: result.counts.deliveredToday, icon: CheckCircle2, color: "bg-emerald-50 text-emerald-700" },
          { label: "Pendientes de liquidar", value: result.counts.unpaid, icon: CreditCard, color: "bg-orange-50 text-orange-700" }].map(metric => <div key={metric.label} className="flex items-center gap-4 rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <span className={`grid size-12 shrink-0 place-items-center rounded-xl ${metric.color}`}><metric.icon aria-hidden="true" className="size-6" /></span>
          <div><p className="text-sm text-slate-500">{metric.label}</p><p className="mt-1 text-3xl font-bold text-slate-950">{metric.value}</p></div>
        </div>)}
      </div>}
      {receiving && <section className="rounded-xl border border-blue-200 bg-blue-50 p-5">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div><h2 className="font-semibold text-blue-950">Recibir del taller</h2><p className="mt-1 text-sm leading-6 text-blue-700">Escanea el manifiesto o la etiqueta, o busca el folio en la lista. Revisa el equipo y confirma su llegada con tu NIP.</p></div>
          <button type="button" disabled={lookingUp} onClick={() => setScanning(true)} className="inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground disabled:opacity-50"><QrCode aria-hidden="true" className="size-5" />{lookingUp ? "Buscando…" : "Escanear QR / barras"}</button>
        </div>
        {lookupMessage && <p role="alert" className="mt-4 rounded-lg bg-white p-3 text-sm text-red-700">{lookupMessage}</p>}
      </section>}
      <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        <form method="get" action={href} className="flex flex-col gap-3 border-b border-slate-200 p-4 sm:flex-row sm:items-end">
          <div className="flex-1"><label htmlFor="delivery-list-search" className="sr-only">Buscar equipo</label><div className="relative"><Search aria-hidden="true" className="absolute left-3 top-3 size-5 text-slate-400" /><input id="delivery-list-search" type="search" name="q" defaultValue={filters.search} placeholder="Buscar folio, cliente, teléfono, IMEI o equipo" maxLength={120} className="h-11 w-full rounded-lg border border-slate-300 pl-10 pr-3 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/20" /></div></div>
          <div><label htmlFor="delivery-list-sort" className="sr-only">Ordenar equipos</label><select id="delivery-list-sort" name="sort" defaultValue={filters.sort} className="h-11 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm sm:w-auto"><option value="updated">Última actualización</option><option value="newest">Más recientes</option><option value="oldest">Más antiguos</option></select></div>
          <button type="submit" className="h-11 rounded-lg bg-primary px-5 text-sm font-semibold text-primary-foreground hover:opacity-90">Buscar</button>
          <button type="button" onClick={() => router.refresh()} aria-label="Actualizar lista" className="inline-flex h-11 items-center justify-center rounded-lg border border-slate-300 px-3 text-slate-600 hover:bg-slate-50"><RotateCw aria-hidden="true" className="size-4" /></button>
        </form>
        {result.status === "error" ? <div className="p-5"><p role="alert" className="rounded-lg bg-red-50 p-4 text-sm text-red-700">{result.message}</p></div>
          : result.items.length === 0 ? <div className="px-5 py-16 text-center"><Truck aria-hidden="true" className="mx-auto size-9 text-slate-300" /><h2 className="mt-4 font-semibold text-slate-900">{filters.search ? "No se encontraron equipos" : receiving ? "Sin equipos pendientes de recibir" : "Sin equipos listos para entregar"}</h2><p className="mx-auto mt-2 max-w-md text-sm leading-6 text-slate-500">{filters.search ? "Prueba con otro folio, cliente o equipo." : receiving ? "Aquí aparecerán los equipos que el taller ya confirmó de regreso a tu sucursal." : "Los equipos aparecerán cuando confirmes su recepción de regreso del taller."}</p>{filters.search && <Link href={href} className="mt-4 inline-block text-sm font-semibold text-primary hover:underline">Limpiar búsqueda</Link>}</div>
            : <div className="overflow-x-auto"><table className="w-full min-w-[800px] text-left text-sm"><thead className="bg-slate-50 text-xs font-semibold text-slate-500"><tr><th scope="col" className="px-5 py-4">Folio / cliente</th><th scope="col" className="px-5 py-4">Equipo</th><th scope="col" className="px-5 py-4">Categorías</th><th scope="col" className="px-5 py-4">{receiving ? "Enviado por taller" : "Estado de pago"}</th><th scope="col" className="px-5 py-4"><span className="sr-only">Ver detalle</span></th></tr></thead>
              <tbody className="divide-y divide-slate-100">{result.items.map(item => <tr key={item.id} className="hover:bg-slate-50/70"><td className="px-5 py-5"><Link href={`${href}/${item.id}`} className="font-mono font-semibold text-primary hover:underline">{item.folio}</Link><p className="mt-2 font-medium text-slate-900">{item.customerName}</p><p className="mt-1 text-xs text-slate-500">{item.customerPhone}</p></td><td className="px-5 py-5"><Link href={`${href}/${item.id}`} className="font-medium text-slate-900 hover:text-primary hover:underline">{item.equipmentName}</Link>{!receiving && <p className="mt-2 text-xs text-slate-500">Recibido {formatTransferDate(item.date)}</p>}</td><td className="px-5 py-5"><div className="flex max-w-52 flex-wrap gap-1.5">{item.categories.map(category => <span key={category} className="rounded-md bg-slate-100 px-2 py-1 text-xs text-slate-600">{category}</span>)}</div></td><td className="px-5 py-5">{receiving ? <time dateTime={item.date} className="text-xs text-slate-600">{formatTransferDate(item.date)}</time> : item.totals && <><DeliveryPaymentBadge totals={item.totals} />{item.totals.confirmed && item.totals.balanceCents > 0 && <p className="mt-2 text-xs font-semibold text-slate-700">Falta {folioMoney(item.totals.balanceCents)}</p>}</>}</td><td className="px-5 py-5"><Link href={`${href}/${item.id}`} aria-label={`Ver ${item.folio}`} className="inline-flex size-10 items-center justify-center rounded-lg text-primary hover:bg-blue-50"><ArrowUpRight aria-hidden="true" className="size-5" /></Link></td></tr>)}</tbody></table></div>}
        {result.status === "success" && <footer className="flex flex-wrap items-center justify-between gap-4 border-t border-slate-200 px-5 py-4 text-xs text-slate-500"><p>{result.total === 0 ? "0 equipos" : `${(filters.page-1)*5+1}–${Math.min(filters.page*5,result.total)} de ${result.total} equipos`}</p><nav aria-label="Páginas de equipos" className="flex gap-1">{getRepairListPages(filters.page,result.pageCount).map((page,index) => page === "gap" ? <span key={`gap-${index}`} className="px-2 py-2">…</span> : <Link key={page} href={customerDeliveryListHref(section,{...filters,page})} aria-current={page===filters.page ? "page" : undefined} className={`inline-flex min-h-9 min-w-9 items-center justify-center rounded-lg px-2 font-semibold ${page===filters.page ? "bg-primary text-primary-foreground" : "hover:bg-slate-100"}`}>{page}</Link>)}</nav></footer>}
      </section>
      {scanning && <WorkshopReceiptScanner onDetected={lookup} onClose={() => setScanning(false)} />}
    </div>
  );
}
