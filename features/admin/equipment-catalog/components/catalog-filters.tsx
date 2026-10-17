import Link from "next/link";

import { ADMIN_CATALOG_PATH, type CatalogFilters } from "@/features/admin/equipment-catalog/lib/catalog";

const inputClassName = "h-11 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-950 outline-none focus:border-[var(--primary)] focus:ring-2 focus:ring-blue-100";

export function CatalogFiltersView({ filters }: { filters: CatalogFilters }) {
  return (
    <form action={ADMIN_CATALOG_PATH} method="get"
      className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
      <input type="hidden" name="tab" value={filters.tab} />
      <div className={`grid items-end gap-4 ${filters.tab === "modelos" ? "lg:grid-cols-[1fr_1fr_180px_auto]" : "lg:grid-cols-[1fr_200px_auto]"}`}>
        <label className="space-y-2">
          <span className="text-sm font-semibold text-slate-700">{filters.tab === "marcas" ? "Buscar marca" : "Buscar modelo"}</span>
          <input type="search" name="buscar" maxLength={120} autoComplete="off"
            defaultValue={filters.search} placeholder={filters.tab === "marcas" ? "Ej. Samsung" : "Ej. Galaxy S24"}
            className={inputClassName} />
        </label>
        {filters.tab === "modelos" && (
          <label className="space-y-2">
            <span className="text-sm font-semibold text-slate-700">Filtrar por marca</span>
            <input type="search" name="marca" maxLength={120} autoComplete="off"
              defaultValue={filters.brandSearch} placeholder="Nombre de la marca" className={inputClassName} />
          </label>
        )}
        <label className="space-y-2">
          <span className="text-sm font-semibold text-slate-700">{filters.tab === "marcas" ? "Estado de la marca" : "Estado del modelo"}</span>
          <select name="estado" defaultValue={filters.status} className={inputClassName}>
            <option value="todos">Todos</option>
            <option value="activos">Activos</option>
            <option value="inactivos">Inactivos</option>
          </select>
        </label>
        <div className="flex items-center gap-3">
          <button type="submit" className="h-11 rounded-lg bg-[var(--primary)] px-5 text-sm font-semibold text-white! hover:opacity-90">
            Buscar
          </button>
          <Link href={`${ADMIN_CATALOG_PATH}?tab=${filters.tab}`}
            className="inline-flex h-11 items-center rounded-lg px-2 text-sm font-semibold text-slate-600 hover:text-slate-950">
            Limpiar
          </Link>
        </div>
      </div>
    </form>
  );
}
