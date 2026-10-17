import { ChevronLeft, ChevronRight, MonitorSmartphone } from "lucide-react";
import Link from "next/link";

import { ADMIN_EQUIPMENT_PAGE_SIZE, getAdminEquipmentHref, type AdminEquipmentResult } from "@/features/admin/equipment/lib/equipment-list";
import { GLOBAL_FOLIO_STATES, getRepairListPages } from "@/features/employee/repairs/lib/repair-list";

const dateFormatter = new Intl.DateTimeFormat("es-MX", { day: "2-digit", month: "short", year: "numeric", timeZone: "America/Mexico_City" });
type ListData = Extract<AdminEquipmentResult, { status: "success" }>;

export function AdminEquipmentList({ data }: { data: ListData }) {
  const first = data.items.length ? (data.filters.page - 1) * ADMIN_EQUIPMENT_PAGE_SIZE + 1 : 0;
  const last = data.items.length ? first + data.items.length - 1 : 0;
  const pageClassName = "inline-flex h-9 min-w-9 items-center justify-center gap-1 rounded-lg border px-3 text-sm font-medium";
  return (
    <section aria-label="Equipos de todas las sucursales" className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
      <div className="overflow-x-auto">
        <table className="w-full min-w-[980px] text-left text-sm">
          <caption className="sr-only">Folios, sucursal y estado global de los equipos.</caption>
          <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase text-slate-500">
            <tr>{["Folio", "Cliente", "Equipo", "Sucursal", "Reparaciones", "Estado", "Acción"].map(column => <th key={column} scope="col" className="px-5 py-4">{column}</th>)}</tr>
          </thead>
          <tbody className="divide-y divide-slate-200">
            {data.items.map(item => {
              const state = GLOBAL_FOLIO_STATES[item.state];
              const href = `/admin/equipos/${item.id}`;
              return (
                <tr key={item.id} className="align-top hover:bg-slate-50/60">
                  <td className="px-5 py-5"><Link href={href} prefetch={false} className="rounded font-mono font-semibold text-slate-950 hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary">{item.folio}</Link><time dateTime={item.receivedAt} className="mt-1 block whitespace-nowrap text-xs text-slate-500">{dateFormatter.format(new Date(item.receivedAt))}</time></td>
                  <td className="px-5 py-5"><p className="max-w-xs break-words font-medium text-slate-950">{item.customerName}</p><p className="mt-1 text-xs text-slate-500">{item.customerPhone}</p></td>
                  <td className="max-w-xs break-words px-5 py-5 text-slate-600">{item.equipmentName}</td>
                  <td className="px-5 py-5 text-slate-600">{item.branchName}</td>
                  <td className="whitespace-nowrap px-5 py-5 text-slate-600">{item.repairCount} {item.repairCount === 1 ? "reparación" : "reparaciones"}</td>
                  <td className="px-5 py-5"><span className={`inline-flex whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-semibold ${state.className}`}>{state.label}</span></td>
                  <td className="px-5 py-5"><Link href={href} prefetch={false} className="inline-flex whitespace-nowrap rounded-lg px-2 py-1 text-sm font-semibold text-primary hover:bg-blue-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary">Ver detalle<span className="sr-only"> de {item.folio}</span></Link></td>
                </tr>
              );
            })}
            {data.items.length === 0 && <tr><td colSpan={7} className="px-5 py-14 text-center"><MonitorSmartphone aria-hidden="true" className="mx-auto size-10 text-slate-300" /><p className="mt-3 font-semibold text-slate-700">No se encontraron equipos</p><p className="mt-1 text-sm text-slate-500">Prueba con otros filtros o limpia la búsqueda.</p></td></tr>}
          </tbody>
        </table>
      </div>
      <footer className="flex flex-col gap-4 border-t border-slate-200 px-5 py-5 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm text-slate-500">Mostrando {first.toLocaleString("es-MX")}–{last.toLocaleString("es-MX")} de {data.total.toLocaleString("es-MX")} equipos</p>
        <nav aria-label="Paginación de equipos" className="flex flex-wrap items-center gap-1.5">
          {data.filters.page > 1 ? <Link href={getAdminEquipmentHref(data.filters, data.filters.page - 1)} className={`${pageClassName} border-slate-200 text-slate-600 hover:bg-slate-50`}><ChevronLeft aria-hidden="true" className="size-4" /><span className="sr-only">Anterior</span></Link> : <span aria-disabled="true" className={`${pageClassName} border-slate-100 text-slate-300`}><ChevronLeft aria-hidden="true" className="size-4" /><span className="sr-only">Anterior</span></span>}
          {getRepairListPages(data.filters.page, data.pageCount).map((page, index) => page === "gap" ? <span key={`gap-${index}`} className="px-1 text-slate-400">…</span> : <Link key={page} href={getAdminEquipmentHref(data.filters, page)} aria-current={page === data.filters.page ? "page" : undefined} className={`${pageClassName} ${page === data.filters.page ? "border-primary bg-primary text-primary-foreground!" : "border-slate-200 text-slate-600 hover:bg-slate-50"}`}>{page}</Link>)}
          {data.filters.page < data.pageCount ? <Link href={getAdminEquipmentHref(data.filters, data.filters.page + 1)} className={`${pageClassName} border-slate-200 text-slate-600 hover:bg-slate-50`}><span className="sr-only">Siguiente</span><ChevronRight aria-hidden="true" className="size-4" /></Link> : <span aria-disabled="true" className={`${pageClassName} border-slate-100 text-slate-300`}><span className="sr-only">Siguiente</span><ChevronRight aria-hidden="true" className="size-4" /></span>}
        </nav>
      </footer>
    </section>
  );
}
