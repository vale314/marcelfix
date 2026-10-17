"use client";

import { Search } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";

import { ADMIN_EQUIPMENT_PATH, type AdminEquipmentBranch, type AdminEquipmentFilters } from "@/features/admin/equipment/lib/equipment-list";
import { GLOBAL_FOLIO_STATES } from "@/features/employee/repairs/lib/repair-list";

const fieldClassName = "h-11 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-950 outline-none transition focus:border-[var(--primary)] focus:ring-2 focus:ring-blue-100";
const labelClassName = "text-xs font-semibold uppercase tracking-wide text-slate-500";

export function AdminEquipmentFiltersView({ filters, branches }: { filters: AdminEquipmentFilters; branches: AdminEquipmentBranch[] }) {
  const router = useRouter();
  const [period, setPeriod] = useState(filters.period);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const params = new URLSearchParams();
    const search = String(form.get("q") ?? "").trim();
    const selectedPeriod = String(form.get("periodo") ?? "todas");
    const state = String(form.get("estado") ?? "");
    const branch = String(form.get("sucursal") ?? "");
    if (search) params.set("q", search);
    if (selectedPeriod !== "todas") params.set("periodo", selectedPeriod);
    if (selectedPeriod === "personalizado") {
      params.set("desde", String(form.get("desde") ?? ""));
      params.set("hasta", String(form.get("hasta") ?? ""));
    }
    if (state) params.set("estado", state);
    if (branch) params.set("sucursal", branch);
    const query = params.toString();
    router.push(ADMIN_EQUIPMENT_PATH + (query ? `?${query}` : ""));
  }

  return (
    <form onSubmit={submit} className="space-y-5 rounded-xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
      <div className="flex flex-col gap-3 sm:flex-row">
        <label className="relative block min-w-0 flex-1">
          <span className="sr-only">Buscar por folio, cliente, teléfono, IMEI, marca o modelo</span>
          <Search aria-hidden="true" className="pointer-events-none absolute left-3 top-3.5 size-4 text-slate-400" />
          <input type="search" name="q" maxLength={120} defaultValue={filters.search} autoComplete="off"
            placeholder="Buscar por folio, cliente, teléfono, IMEI, marca o modelo…" className={`${fieldClassName} pl-10`} />
        </label>
        <button type="submit" className="h-11 rounded-lg bg-[var(--primary)] px-5 text-sm font-semibold text-white! transition hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2">Buscar</button>
      </div>
      <div className="grid items-end gap-4 md:grid-cols-3 lg:grid-cols-[1fr_1fr_1fr_auto]">
        <label className="block space-y-2">
          <span className={labelClassName}>Fecha de recepción</span>
          <select name="periodo" value={period} onChange={event => {
            const next = event.target.value;
            setPeriod(next === "dia" || next === "semana" || next === "mes" || next === "personalizado" ? next : "todas");
            if (next !== "personalizado") event.currentTarget.form?.requestSubmit();
          }} className={fieldClassName}>
            <option value="todas">Todas las fechas</option>
            <option value="dia">Hoy</option>
            <option value="semana">Esta semana</option>
            <option value="mes">Este mes</option>
            <option value="personalizado">Personalizado</option>
          </select>
        </label>
        <label className="block space-y-2">
          <span className={labelClassName}>Estado global</span>
          <select name="estado" defaultValue={filters.state} onChange={event => event.currentTarget.form?.requestSubmit()} className={fieldClassName}>
            <option value="">Todos</option>
            {Object.entries(GLOBAL_FOLIO_STATES).map(([value, state]) => <option key={value} value={value}>{state.label}</option>)}
          </select>
        </label>
        <label className="block space-y-2">
          <span className={labelClassName}>Sucursal</span>
          <select name="sucursal" defaultValue={filters.branchId ?? ""} onChange={event => event.currentTarget.form?.requestSubmit()} className={fieldClassName}>
            <option value="">Todas</option>
            {branches.map(branch => <option key={branch.id} value={branch.id}>{branch.name}{branch.isActive ? "" : " (Inactiva)"}</option>)}
          </select>
        </label>
        <Link href={ADMIN_EQUIPMENT_PATH} className="inline-flex h-11 items-center rounded-lg px-2 text-sm font-semibold text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary">Limpiar filtros</Link>
      </div>
      {period === "personalizado" && (
        <div className="grid max-w-xl gap-4 sm:grid-cols-2">
          <label className="block space-y-2"><span className={labelClassName}>Desde</span><input type="date" name="desde" defaultValue={filters.from} required className={fieldClassName} /></label>
          <label className="block space-y-2"><span className={labelClassName}>Hasta</span><input type="date" name="hasta" defaultValue={filters.to} required className={fieldClassName} /></label>
        </div>
      )}
    </form>
  );
}
