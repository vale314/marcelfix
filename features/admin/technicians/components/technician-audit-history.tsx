import { ChevronLeft, ChevronRight, History, Search, X } from "lucide-react";
import Link from "next/link";

import type { MetricsPeriod } from "@/features/admin/metrics/lib/resolve-metrics-filters";
import type { TechnicianAuditResult } from "@/features/admin/technicians/queries/get-technician-audit";

type TechnicianAuditHistoryProps = {
  technicianId: string;
  audit: TechnicianAuditResult;
  filters: {
    period: MetricsPeriod;
    from: string;
    to: string;
    auditSearch: string;
  };
};

const dateTimeFormatter = new Intl.DateTimeFormat("es-MX", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "America/Mexico_City",
});

export function TechnicianAuditHistory({
  technicianId,
  audit,
  filters,
}: TechnicianAuditHistoryProps) {
  function getBaseParams() {
    const params = new URLSearchParams();

    params.set("periodo", filters.period);

    if (filters.period === "personalizado") {
      params.set("desde", filters.from);
      params.set("hasta", filters.to);
    }

    if (filters.auditSearch) {
      params.set("folio", filters.auditSearch);
    }

    return params;
  }

  function getPageHref(page: number) {
    const params = getBaseParams();

    if (page > 1) {
      params.set("pagina_auditoria", String(page));
    }

    return `/admin/tecnicos/${technicianId}?${params.toString()}`;
  }

  const clearSearchParams = getBaseParams();

  clearSearchParams.delete("folio");

  const clearSearchHref = `/admin/tecnicos/${technicianId}?${clearSearchParams.toString()}`;

  return (
    <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
      <div className="flex flex-col gap-4 border-b border-slate-200 p-5 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <History
              aria-hidden="true"
              className="size-5 text-[var(--primary)]"
              strokeWidth={1.8}
            />

            <h2 className="text-lg font-semibold text-slate-950">
              Auditoría del técnico
            </h2>
          </div>

          <p className="mt-1 text-sm text-slate-500">
            Historial completo e inmutable de las acciones del técnico.
          </p>
        </div>

        <form
          action={`/admin/tecnicos/${technicianId}`}
          method="get"
          className="flex w-full max-w-md gap-2"
        >
          <input type="hidden" name="periodo" value={filters.period} />

          {filters.period === "personalizado" && (
            <>
              <input type="hidden" name="desde" value={filters.from} />
              <input type="hidden" name="hasta" value={filters.to} />
            </>
          )}

          <label className="relative min-w-0 flex-1">
            <span className="sr-only">Buscar por folio</span>

            <Search
              aria-hidden="true"
              className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400"
              strokeWidth={1.8}
            />

            <input
              type="search"
              name="folio"
              defaultValue={filters.auditSearch}
              placeholder="Buscar por folio"
              className="h-10 w-full rounded-lg border border-slate-300 bg-white pl-9 pr-3 text-sm text-slate-950 outline-none transition placeholder:text-slate-400 focus:border-[var(--primary)] focus:ring-2 focus:ring-blue-100"
            />
          </label>

          <button
            type="submit"
            className="h-10 rounded-lg bg-[var(--primary)] px-4 text-sm font-semibold text-white! transition hover:opacity-90"
          >
            Buscar
          </button>

          {filters.auditSearch && (
            <Link
              href={clearSearchHref}
              aria-label="Limpiar búsqueda"
              title="Limpiar búsqueda"
              className="grid size-10 shrink-0 place-items-center rounded-lg border border-slate-300 bg-white text-slate-500 transition hover:bg-slate-50 hover:text-slate-950"
            >
              <X aria-hidden="true" className="size-4" />
            </Link>
          )}
        </form>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full min-w-[1200px] text-left">
          <thead className="bg-slate-50">
            <tr className="border-b border-slate-200">
              <TableHeading>Fecha y hora</TableHeading>
              <TableHeading>Acción</TableHeading>
              <TableHeading>Folio</TableHeading>
              <TableHeading>Subfolio</TableHeading>
              <TableHeading>Origen</TableHeading>
              <TableHeading>Destino</TableHeading>
              <TableHeading>Detalle</TableHeading>
            </tr>
          </thead>

          <tbody className="divide-y divide-slate-100">
            {audit.items.map((item) => (
              <tr key={item.id} className="transition hover:bg-slate-50">
                <TableCell>
                  <span className="whitespace-nowrap text-slate-600">
                    {dateTimeFormatter.format(new Date(item.createdAt))}
                  </span>
                </TableCell>

                <TableCell>
                  <span className="whitespace-nowrap font-semibold text-slate-950">
                    {item.action}
                  </span>
                </TableCell>

                <TableCell>
                  <span className="whitespace-nowrap font-mono text-sm font-semibold text-[var(--primary)]">
                    {item.folio}
                  </span>
                </TableCell>

                <TableCell>
                  <span className="whitespace-nowrap font-mono text-sm text-slate-600">
                    {item.subfolio}
                  </span>
                </TableCell>

                <TableCell>
                  <span className="whitespace-nowrap text-slate-600">
                    {item.origin}
                  </span>
                </TableCell>

                <TableCell>
                  <span className="whitespace-nowrap text-slate-600">
                    {item.destination}
                  </span>
                </TableCell>

                <TableCell>
                  <span className="block max-w-xs text-slate-600">
                    {item.detail}
                  </span>
                </TableCell>
              </tr>
            ))}

            {audit.items.length === 0 && (
              <tr>
                <td colSpan={7} className="px-6 py-14 text-center">
                  <History
                    aria-hidden="true"
                    className="mx-auto size-9 text-slate-300"
                    strokeWidth={1.5}
                  />

                  <p className="mt-3 font-semibold text-slate-700">
                    No se encontraron acciones
                  </p>

                  <p className="mt-1 text-sm text-slate-500">
                    Este técnico todavía no tiene actividad registrada
                    {filters.auditSearch ? " con el folio indicado." : "."}
                  </p>
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <footer className="flex flex-col gap-3 border-t border-slate-200 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm text-slate-500">
          {audit.total.toLocaleString("es-MX")}{" "}
          {audit.total === 1 ? "acción registrada" : "acciones registradas"}
        </p>

        {audit.totalPages > 1 && (
          <div className="flex items-center gap-3">
            {audit.page > 1 ? (
              <PaginationLink
                href={getPageHref(audit.page - 1)}
                label="Anterior"
                icon="previous"
              />
            ) : (
              <PaginationDisabled label="Anterior" icon="previous" />
            )}

            <span className="text-sm font-medium text-slate-600">
              Página {audit.page} de {audit.totalPages}
            </span>

            {audit.page < audit.totalPages ? (
              <PaginationLink
                href={getPageHref(audit.page + 1)}
                label="Siguiente"
                icon="next"
              />
            ) : (
              <PaginationDisabled label="Siguiente" icon="next" />
            )}
          </div>
        )}
      </footer>
    </section>
  );
}

function TableHeading({ children }: { children: React.ReactNode }) {
  return (
    <th
      scope="col"
      className="px-5 py-3 text-xs font-semibold uppercase tracking-wide text-slate-500"
    >
      {children}
    </th>
  );
}

function TableCell({ children }: { children: React.ReactNode }) {
  return <td className="px-5 py-4 align-top text-sm">{children}</td>;
}

type PaginationControlProps = {
  label: string;
  icon: "previous" | "next";
};

function PaginationLink({
  href,
  label,
  icon,
}: PaginationControlProps & { href: string }) {
  return (
    <Link
      href={href}
      className="flex h-9 items-center gap-1 rounded-lg border border-slate-300 bg-white px-3 text-sm font-semibold text-slate-600 transition hover:bg-slate-50 hover:text-slate-950"
    >
      {icon === "previous" && <ChevronLeft className="size-4" />}
      {label}
      {icon === "next" && <ChevronRight className="size-4" />}
    </Link>
  );
}

function PaginationDisabled({ label, icon }: PaginationControlProps) {
  return (
    <span className="flex h-9 cursor-not-allowed items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-3 text-sm font-semibold text-slate-300">
      {icon === "previous" && <ChevronLeft className="size-4" />}
      {label}
      {icon === "next" && <ChevronRight className="size-4" />}
    </span>
  );
}
