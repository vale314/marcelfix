import { Building2, ChevronLeft, ChevronRight } from "lucide-react";
import Link from "next/link";

import type { ResolvedBranchesFilters } from "@/features/admin/branches/lib/resolve-branches-filters";
import type { BranchesListResult } from "@/features/admin/branches/queries/get-branches-list";

type BranchesTableProps = {
  result: BranchesListResult;
  filters: ResolvedBranchesFilters;
};

const dateFormatter = new Intl.DateTimeFormat("es-MX", {
  dateStyle: "medium",
  timeZone: "America/Mexico_City",
});

export function BranchesTable({ result, filters }: BranchesTableProps) {
  function getPageHref(page: number) {
    const params = new URLSearchParams();

    if (filters.status !== "todas") {
      params.set("estado", filters.status);
    }

    if (filters.search) {
      params.set("buscar", filters.search);
    }

    if (page > 1) {
      params.set("pagina", String(page));
    }

    const query = params.toString();

    return query ? `/admin/sucursales?${query}` : "/admin/sucursales";
  }

  const firstResult =
    result.total === 0 ? 0 : (result.page - 1) * result.pageSize + 1;

  const lastResult = Math.min(result.page * result.pageSize, result.total);

  return (
    <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
      <div className="overflow-x-auto">
        <table className="w-full min-w-[900px] text-left">
          <thead className="bg-slate-50">
            <tr className="border-b border-slate-200">
              <TableHeading>Sucursal</TableHeading>
              <TableHeading>Estado</TableHeading>
              <TableHeading>Dirección</TableHeading>
              <TableHeading>Fecha de alta</TableHeading>
              <TableHeading>Acciones</TableHeading>
            </tr>
          </thead>

          <tbody className="divide-y divide-slate-100">
            {result.items.map((branch) => (
              <tr key={branch.id} className="transition hover:bg-slate-50">
                <TableCell>
                  <span className="font-semibold text-slate-950">
                    {branch.name}
                  </span>
                </TableCell>

                <TableCell>
                  <span
                    className={`inline-flex rounded-full px-3 py-1 text-xs font-semibold ${
                      branch.isActive
                        ? "bg-emerald-50 text-emerald-700"
                        : "bg-slate-100 text-slate-600"
                    }`}
                  >
                    {branch.isActive ? "Activo" : "Inactivo"}
                  </span>
                </TableCell>

                <TableCell>
                  <span className="text-slate-600">{branch.address}</span>
                </TableCell>

                <TableCell>
                  <span className="whitespace-nowrap text-slate-600">
                    {dateFormatter.format(new Date(branch.createdAt))}
                  </span>
                </TableCell>

                <TableCell>
                  <Link
                    href={`/admin/sucursales/${branch.id}`}
                    className="inline-flex h-9 items-center rounded-lg px-3 text-sm font-semibold text-[var(--primary)] transition hover:bg-blue-50"
                  >
                    Ver más
                  </Link>
                </TableCell>
              </tr>
            ))}

            {result.items.length === 0 && (
              <tr>
                <td colSpan={5} className="px-6 py-14 text-center">
                  <Building2
                    aria-hidden="true"
                    className="mx-auto size-9 text-slate-300"
                    strokeWidth={1.5}
                  />

                  <p className="mt-3 font-semibold text-slate-700">
                    No se encontraron sucursales
                  </p>

                  <p className="mt-1 text-sm text-slate-500">
                    No existen sucursales que coincidan con los filtros
                    seleccionados.
                  </p>
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <footer className="flex flex-col gap-3 border-t border-slate-200 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm text-slate-500">
          Mostrando {firstResult.toLocaleString("es-MX")}–
          {lastResult.toLocaleString("es-MX")} de{" "}
          {result.total.toLocaleString("es-MX")} resultados
        </p>

        {result.totalPages > 1 && (
          <div className="flex items-center gap-3">
            {result.page > 1 ? (
              <PaginationLink
                href={getPageHref(result.page - 1)}
                label="Anterior"
                icon="previous"
              />
            ) : (
              <PaginationDisabled label="Anterior" icon="previous" />
            )}

            <span className="text-sm font-medium text-slate-600">
              Página {result.page} de {result.totalPages}
            </span>

            {result.page < result.totalPages ? (
              <PaginationLink
                href={getPageHref(result.page + 1)}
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
  return <td className="px-5 py-4 align-middle text-sm">{children}</td>;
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
