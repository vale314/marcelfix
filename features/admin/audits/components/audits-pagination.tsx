import { ChevronLeft, ChevronRight } from "lucide-react";
import Link from "next/link";

import type { ResolvedAuditsFilters } from "@/features/admin/audits/lib/resolve-audits-filters";

type AuditsPaginationProps = {
  filters: ResolvedAuditsFilters;
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
  basePath?: "/admin/auditorias" | "/empleado/auditoria";
};

type VisiblePage = number | "ellipsis-start" | "ellipsis-end";

export function AuditsPagination({
  filters,
  total,
  page,
  pageSize,
  totalPages,
  basePath = "/admin/auditorias",
}: AuditsPaginationProps) {
  function getPageHref(nextPage: number) {
    const params = new URLSearchParams();

    if (filters.tab === "tecnicos") {
      params.set("tipo", "tecnicos");
    }

    if (filters.search) {
      params.set("buscar", filters.search);
    }

    if (filters.actorId) {
      params.set("persona", filters.actorId);
    }

    if (filters.activity) {
      params.set("actividad", filters.activity);
    }

    if (nextPage > 1) {
      params.set("pagina", String(nextPage));
    }

    const query = params.toString();

    return query ? `${basePath}?${query}` : basePath;
  }

  const firstResult = total === 0 ? 0 : (page - 1) * pageSize + 1;

  const lastResult = Math.min(page * pageSize, total);

  const visiblePages = getVisiblePages(page, totalPages);

  return (
    <footer className="flex flex-col gap-3 border-t border-slate-200 px-5 py-4 lg:flex-row lg:items-center lg:justify-between">
      <p className="text-sm text-slate-500">
        Mostrando {firstResult.toLocaleString("es-MX")}–
        {lastResult.toLocaleString("es-MX")} de {total.toLocaleString("es-MX")}{" "}
        registros
      </p>

      {totalPages > 1 && (
        <nav
          aria-label="Paginación de auditorías"
          className="flex flex-wrap items-center gap-1"
        >
          {page > 1 ? (
            <PaginationLink
              href={getPageHref(page - 1)}
              label="Anterior"
              icon="previous"
            />
          ) : (
            <PaginationDisabled label="Anterior" icon="previous" />
          )}

          {visiblePages.map((visiblePage) => {
            if (typeof visiblePage !== "number") {
              return (
                <span
                  key={visiblePage}
                  className="grid size-9 place-items-center text-sm text-slate-400"
                >
                  …
                </span>
              );
            }

            if (visiblePage === page) {
              return (
                <span
                  key={visiblePage}
                  aria-current="page"
                  className="grid size-9 place-items-center rounded-lg bg-[var(--primary)] text-sm font-semibold text-white"
                >
                  {visiblePage}
                </span>
              );
            }

            return (
              <Link
                key={visiblePage}
                href={getPageHref(visiblePage)}
                aria-label={`Ir a la página ${visiblePage}`}
                className="grid size-9 place-items-center rounded-lg border border-slate-300 bg-white text-sm font-semibold text-slate-600 transition hover:bg-slate-50 hover:text-slate-950"
              >
                {visiblePage}
              </Link>
            );
          })}

          {page < totalPages ? (
            <PaginationLink
              href={getPageHref(page + 1)}
              label="Siguiente"
              icon="next"
            />
          ) : (
            <PaginationDisabled label="Siguiente" icon="next" />
          )}
        </nav>
      )}
    </footer>
  );
}

function getVisiblePages(
  currentPage: number,
  totalPages: number,
): VisiblePage[] {
  if (totalPages <= 7) {
    return Array.from({ length: totalPages }, (_, index) => index + 1);
  }

  if (currentPage <= 4) {
    return [1, 2, 3, 4, 5, "ellipsis-end", totalPages];
  }

  if (currentPage >= totalPages - 3) {
    return [
      1,
      "ellipsis-start",
      totalPages - 4,
      totalPages - 3,
      totalPages - 2,
      totalPages - 1,
      totalPages,
    ];
  }

  return [
    1,
    "ellipsis-start",
    currentPage - 1,
    currentPage,
    currentPage + 1,
    "ellipsis-end",
    totalPages,
  ];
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
      {icon === "previous" && (
        <ChevronLeft aria-hidden="true" className="size-4" />
      )}

      {label}

      {icon === "next" && (
        <ChevronRight aria-hidden="true" className="size-4" />
      )}
    </Link>
  );
}

function PaginationDisabled({ label, icon }: PaginationControlProps) {
  return (
    <span className="flex h-9 cursor-not-allowed items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-3 text-sm font-semibold text-slate-300">
      {icon === "previous" && (
        <ChevronLeft aria-hidden="true" className="size-4" />
      )}

      {label}

      {icon === "next" && (
        <ChevronRight aria-hidden="true" className="size-4" />
      )}
    </span>
  );
}
