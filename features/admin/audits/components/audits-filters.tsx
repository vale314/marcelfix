"use client";

import { Search } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { FormEvent } from "react";

import {
  employeeAuditModuleOptions,
  technicianAuditActionOptions,
} from "@/features/admin/audits/lib/audit-filter-catalog";
import type { ResolvedAuditsFilters } from "@/features/admin/audits/lib/resolve-audits-filters";
import type { AuditActorOption } from "@/features/admin/audits/queries/get-audit-actor-options";

type AuditsFiltersProps = {
  filters: ResolvedAuditsFilters;
  actorOptions: AuditActorOption[];
  basePath?: "/admin/auditorias" | "/empleado/auditoria";
};

export function AuditsFilters({
  filters,
  actorOptions,
  basePath = "/admin/auditorias",
}: AuditsFiltersProps) {
  const router = useRouter();

  const activityOptions =
    filters.tab === "empleados"
      ? employeeAuditModuleOptions
      : technicianAuditActionOptions;

  const personLabel =
    filters.tab === "empleados" ? "Todos los empleados" : "Todos los técnicos";

  const activityLabel =
    filters.tab === "empleados" ? "Todas las categorías" : "Todas las acciones";

  const clearHref =
    filters.tab === "tecnicos"
      ? `${basePath}?tipo=tecnicos`
      : basePath;

  const hasActiveFilters = Boolean(
    filters.search || filters.actorId || filters.activity,
  );

  function applyForm(form: HTMLFormElement) {
    const formData = new FormData(form);
    const params = new URLSearchParams();

    if (filters.tab === "tecnicos") {
      params.set("tipo", "tecnicos");
    }

    const search = String(formData.get("buscar") ?? "").trim();

    const actorId = String(formData.get("persona") ?? "").trim();

    const activity = String(formData.get("actividad") ?? "").trim();

    if (search) {
      params.set("buscar", search);
    }

    if (actorId) {
      params.set("persona", actorId);
    }

    if (activity) {
      params.set("actividad", activity);
    }

    const query = params.toString();

    router.push(query ? `${basePath}?${query}` : basePath);
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    applyForm(event.currentTarget);
  }

  return (
    <form
      key={[
        filters.tab,
        filters.search,
        filters.actorId,
        filters.activity,
      ].join(":")}
      onSubmit={handleSubmit}
      className="flex flex-col gap-3 xl:flex-row xl:items-center"
    >
      <label className="relative min-w-0 flex-1 xl:max-w-sm">
        <span className="sr-only">Buscar por folio o subfolio</span>

        <Search
          aria-hidden="true"
          className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400"
          strokeWidth={1.8}
        />

        <input
          type="search"
          name="buscar"
          defaultValue={filters.search}
          placeholder="Buscar por folio o subfolio..."
          className="h-11 w-full rounded-lg border border-slate-300 bg-white pl-9 pr-3 text-sm text-slate-950 outline-none transition placeholder:text-slate-400 focus:border-[var(--primary)] focus:ring-2 focus:ring-blue-100"
        />
      </label>

      <label className="min-w-0 xl:w-64">
        <span className="sr-only">Filtrar por persona</span>

        <select
          name="persona"
          defaultValue={filters.actorId ?? ""}
          onChange={(event) => {
            event.currentTarget.form?.requestSubmit();
          }}
          className="h-11 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm font-semibold text-slate-700 outline-none transition focus:border-[var(--primary)] focus:ring-2 focus:ring-blue-100"
        >
          <option value="">{personLabel}</option>

          {actorOptions.map((actor) => (
            <option key={actor.id} value={actor.id}>
              {actor.name}
              {actor.isActive ? "" : " (Inactivo)"}
            </option>
          ))}
        </select>
      </label>

      <label className="min-w-0 xl:w-60">
        <span className="sr-only">Filtrar por actividad</span>

        <select
          name="actividad"
          defaultValue={filters.activity}
          onChange={(event) => {
            event.currentTarget.form?.requestSubmit();
          }}
          className="h-11 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm font-semibold text-slate-700 outline-none transition focus:border-[var(--primary)] focus:ring-2 focus:ring-blue-100"
        >
          <option value="">{activityLabel}</option>

          {activityOptions.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      </label>

      <button type="submit" className="sr-only">
        Aplicar filtros
      </button>

      <div className="xl:ml-auto">
        {hasActiveFilters ? (
          <Link
            href={clearHref}
            className="inline-flex h-11 items-center text-sm font-semibold text-[var(--primary)] transition hover:underline"
          >
            Limpiar filtros
          </Link>
        ) : (
          <span className="inline-flex h-11 items-center text-sm font-semibold text-slate-300">
            Limpiar filtros
          </span>
        )}
      </div>
    </form>
  );
}
