import { ChevronLeft, ChevronRight } from "lucide-react";
import Link from "next/link";

import { getCatalogHref, type AdminCatalogData } from "@/features/admin/equipment-catalog/lib/catalog";

export function CatalogPagination({ data }: { data: AdminCatalogData }) {
  const page = data.filters.page;
  const first = data.items.length ? (page - 1) * data.pageSize + 1 : 0;
  const last = data.items.length ? first + data.items.length - 1 : 0;
  const controlClass = "inline-flex h-9 items-center gap-1 rounded-lg border px-3 text-sm font-semibold";
  return (
    <footer className="flex flex-col gap-3 border-t border-slate-200 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
      <p className="text-sm text-slate-500">Mostrando {first.toLocaleString("es-MX")}–{last.toLocaleString("es-MX")} de {data.total.toLocaleString("es-MX")} resultados</p>
      {data.totalPages > 1 && (
        <nav aria-label="Paginación del catálogo" className="flex items-center gap-3">
          {page > 1 ? (
            <Link href={getCatalogHref(data.filters, { page: page - 1 })} className={`${controlClass} border-slate-300 text-slate-600 hover:bg-slate-50`}>
              <ChevronLeft aria-hidden="true" className="size-4" /> Anterior
            </Link>
          ) : <span aria-disabled="true" className={`${controlClass} border-slate-200 text-slate-300`}>Anterior</span>}
          <span className="text-sm text-slate-600">{page} / {data.totalPages}</span>
          {page < data.totalPages ? (
            <Link href={getCatalogHref(data.filters, { page: page + 1 })} className={`${controlClass} border-slate-300 text-slate-600 hover:bg-slate-50`}>
              Siguiente <ChevronRight aria-hidden="true" className="size-4" />
            </Link>
          ) : <span aria-disabled="true" className={`${controlClass} border-slate-200 text-slate-300`}>Siguiente</span>}
        </nav>
      )}
    </footer>
  );
}
