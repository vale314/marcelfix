"use client";

import { Pencil, Tags } from "lucide-react";
import { useCallback, useState, type ReactNode } from "react";

import { CatalogPagination } from "@/features/admin/equipment-catalog/components/catalog-pagination";
import { EditCatalogModal } from "@/features/admin/equipment-catalog/components/edit-catalog-modal";
import type { AdminCatalogBrand, AdminCatalogData, AdminCatalogEntry, AdminCatalogModel } from "@/features/admin/equipment-catalog/lib/catalog";

const dateFormatter = new Intl.DateTimeFormat("es-MX", { dateStyle: "medium", timeZone: "America/Mexico_City" });

export function CatalogTables({ data }: { data: AdminCatalogData }) {
  const [selected, setSelected] = useState<AdminCatalogEntry | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const close = useCallback(() => setSelected(null), []);
  const saved = useCallback((text: string) => { setMessage(text); setSelected(null); }, []);
  function edit(entry: AdminCatalogEntry) { setMessage(null); setSelected(entry); }
  return (
    <>
      {message && <p role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-800">{message}</p>}
      <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        <div className="overflow-x-auto">
          {data.tab === "marcas"
            ? <BrandsTable items={data.items} onEdit={edit} />
            : <ModelsTable items={data.items} onEdit={edit} />}
        </div>
        <CatalogPagination data={data} />
      </section>
      {selected && <EditCatalogModal entry={selected} onClose={close} onSaved={saved} />}
    </>
  );
}

function BrandsTable({ items, onEdit }: { items: AdminCatalogBrand[]; onEdit: (entry: AdminCatalogEntry) => void }) {
  return (
    <table className="w-full min-w-[680px] text-left">
      <caption className="sr-only">Marcas del catálogo</caption>
      <thead className="border-b border-slate-200 bg-slate-50"><tr>
        <Heading>Marca</Heading><Heading>Modelos</Heading><Heading>Estado</Heading><Heading>Última actualización</Heading><Heading>Acciones</Heading>
      </tr></thead>
      <tbody className="divide-y divide-slate-100">
        {items.map(item => <tr key={item.id} className="hover:bg-slate-50">
          <Cell><button type="button" onClick={() => onEdit(item)} className="rounded text-left font-semibold text-slate-950 hover:text-blue-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary">{item.name}</button></Cell>
          <Cell>{item.modelCount.toLocaleString("es-MX")}</Cell>
          <Cell><Status active={item.isActive} feminine /></Cell>
          <Cell><time dateTime={item.updatedAt} className="whitespace-nowrap text-slate-500">{dateFormatter.format(new Date(item.updatedAt))}</time></Cell>
          <Cell><EditButton name={item.name} onClick={() => onEdit(item)} /></Cell>
        </tr>)}
        {items.length === 0 && <EmptyRow label="No se encontraron marcas" />}
      </tbody>
    </table>
  );
}

function ModelsTable({ items, onEdit }: { items: AdminCatalogModel[]; onEdit: (entry: AdminCatalogEntry) => void }) {
  return (
    <table className="w-full min-w-[780px] text-left">
      <caption className="sr-only">Modelos del catálogo</caption>
      <thead className="border-b border-slate-200 bg-slate-50"><tr>
        <Heading>Modelo</Heading><Heading>Marca</Heading><Heading>Estado</Heading><Heading>Última actualización</Heading><Heading>Acciones</Heading>
      </tr></thead>
      <tbody className="divide-y divide-slate-100">
        {items.map(item => <tr key={item.id} className="hover:bg-slate-50">
          <Cell><button type="button" onClick={() => onEdit(item)} className="rounded text-left font-semibold text-slate-950 hover:text-blue-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary">{item.name}</button></Cell>
          <Cell><span>{item.brandName}</span>{!item.brandIsActive && <span className="mt-1 block text-xs text-amber-700">Marca inactiva</span>}</Cell>
          <Cell><Status active={item.isActive} /></Cell>
          <Cell><time dateTime={item.updatedAt} className="whitespace-nowrap text-slate-500">{dateFormatter.format(new Date(item.updatedAt))}</time></Cell>
          <Cell><EditButton name={item.name} onClick={() => onEdit(item)} /></Cell>
        </tr>)}
        {items.length === 0 && <EmptyRow label="No se encontraron modelos" />}
      </tbody>
    </table>
  );
}

function Status({ active, feminine = false }: { active: boolean; feminine?: boolean }) {
  return <span className={`inline-flex rounded-full px-3 py-1 text-xs font-semibold ${active ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-600"}`}>
    {active ? (feminine ? "Activa" : "Activo") : (feminine ? "Inactiva" : "Inactivo")}
  </span>;
}
function Heading({ children }: { children: ReactNode }) { return <th scope="col" className="px-5 py-3 text-xs font-semibold uppercase tracking-wide text-slate-500">{children}</th>; }
function Cell({ children }: { children: ReactNode }) { return <td className="px-5 py-4 align-middle text-sm text-slate-600">{children}</td>; }
function EditButton({ name, onClick }: { name: string; onClick: () => void }) {
  return <button type="button" onClick={onClick} aria-label={`Editar ${name}`}
    className="inline-flex h-9 items-center gap-2 rounded-lg px-3 text-sm font-semibold text-blue-700 hover:bg-blue-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary">
    <Pencil aria-hidden="true" className="size-4" /> Editar
  </button>;
}
function EmptyRow({ label }: { label: string }) {
  return <tr><td colSpan={5} className="px-5 py-14 text-center">
    <Tags aria-hidden="true" className="mx-auto size-9 text-slate-300" strokeWidth={1.5} />
    <p className="mt-3 font-semibold text-slate-700">{label}</p>
    <p className="mt-1 text-sm text-slate-500">Prueba con otros filtros o agrega un equipo nuevo al catálogo.</p>
  </td></tr>;
}
