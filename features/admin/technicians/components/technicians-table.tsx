import {
  ChevronLeft,
  ChevronRight,
  MoreHorizontal,
  Wrench,
} from "lucide-react";
import Link from "next/link";

import type { ResolvedTechniciansFilters } from "@/features/admin/technicians/lib/resolve-technicians-filters";
import type { TechniciansListResult } from "@/features/admin/technicians/queries/get-technicians-list";

type TechniciansTableProps = {
  result: TechniciansListResult;
  filters: ResolvedTechniciansFilters;
};

const timeFormatter = new Intl.DateTimeFormat("es-MX", {
  hour: "numeric",
  minute: "2-digit",
  timeZone: "America/Mexico_City",
});

const dateFormatter = new Intl.DateTimeFormat("es-MX", {
  day: "2-digit",
  month: "short",
  year: "numeric",
  timeZone: "America/Mexico_City",
});

function getMexicoDateKey(date: Date) {
  const parts = new Intl.DateTimeFormat("en-US", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    timeZone: "America/Mexico_City",
  }).formatToParts(date);

  const year = parts.find((part) => part.type === "year")?.value;
  const month = parts.find((part) => part.type === "month")?.value;
  const day = parts.find((part) => part.type === "day")?.value;

  return `${year}-${month}-${day}`;
}

function formatLastActivity(value: string | null) {
  if (!value) {
    return "Sin actividad";
  }

  const activityDate = new Date(value);
  const today = new Date();
  const yesterday = new Date(today.getTime() - 86_400_000);

  const activityKey = getMexicoDateKey(activityDate);
  const todayKey = getMexicoDateKey(today);
  const yesterdayKey = getMexicoDateKey(yesterday);

  if (activityKey === todayKey) {
    return `Hoy, ${timeFormatter.format(activityDate)}`;
  }

  if (activityKey === yesterdayKey) {
    return `Ayer, ${timeFormatter.format(activityDate)}`;
  }

  return dateFormatter.format(activityDate);
}

export function TechniciansTable({ result, filters }: TechniciansTableProps) {
  function getPageHref(page: number) {
    const params = new URLSearchParams();

    if (filters.status !== "todos") {
      params.set("estado", filters.status);
    }

    if (filters.search) {
      params.set("buscar", filters.search);
    }

    if (page > 1) {
      params.set("pagina", String(page));
    }

    const query = params.toString();

    return query ? `/admin/tecnicos?${query}` : "/admin/tecnicos";
  }

  const firstResult =
    result.total === 0 ? 0 : (result.page - 1) * result.pageSize + 1;

  const lastResult =
    result.total === 0
      ? 0
      : Math.min(result.page * result.pageSize, result.total);

  return (
    <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
      <div className="overflow-x-auto">
        <table className="w-full min-w-[900px] text-left">
          <thead className="bg-slate-50">
            <tr className="border-b border-slate-200">
              <TableHeading>Técnico</TableHeading>
              <TableHeading>Estado</TableHeading>
              <TableHeading>Acciones realizadas</TableHeading>
              <TableHeading>Equipos reparados</TableHeading>
              <TableHeading>Última actividad</TableHeading>
              <TableHeading align="center">Acciones</TableHeading>
            </tr>
          </thead>

          <tbody className="divide-y divide-slate-100">
            {result.items.map((technician) => (
              <tr key={technician.id} className="transition hover:bg-slate-50">
                <TableCell>
                  <span className="font-semibold text-slate-950">
                    {technician.name}
                  </span>
                </TableCell>

                <TableCell>
                  <span
                    className={`inline-flex rounded-full px-3 py-1 text-xs font-semibold ${
                      technician.isActive
                        ? "bg-emerald-50 text-emerald-700"
                        : "bg-slate-100 text-slate-600"
                    }`}
                  >
                    {technician.isActive ? "Activo" : "Inactivo"}
                  </span>
                </TableCell>

                <TableCell>
                  <span className="font-semibold text-slate-800">
                    {technician.actions.toLocaleString("es-MX")}
                  </span>
                </TableCell>

                <TableCell>
                  <span className="font-semibold text-slate-800">
                    {technician.repairedDevices.toLocaleString("es-MX")}
                  </span>
                </TableCell>

                <TableCell>
                  <span className="whitespace-nowrap text-slate-600">
                    {formatLastActivity(technician.lastActivityAt)}
                  </span>
                </TableCell>

                <TableCell align="center">
                  <Link
                    href={`/admin/tecnicos/${technician.id}`}
                    aria-label={`Consultar a ${technician.name}`}
                    title={`Consultar a ${technician.name}`}
                    className="inline-grid size-9 place-items-center rounded-lg bg-slate-100 text-slate-500 transition hover:bg-slate-200 hover:text-slate-950"
                  >
                    <MoreHorizontal aria-hidden="true" className="size-5" />
                  </Link>
                </TableCell>
              </tr>
            ))}

            {result.items.length === 0 && (
              <tr>
                <td colSpan={6} className="px-6 py-14 text-center">
                  <Wrench
                    aria-hidden="true"
                    className="mx-auto size-10 text-slate-300"
                    strokeWidth={1.5}
                  />

                  <p className="mt-3 font-semibold text-slate-700">
                    No se encontraron técnicos
                  </p>

                  <p className="mt-1 text-sm text-slate-500">
                    {filters.search
                      ? "No existen resultados con el nombre indicado."
                      : "Todavía no hay técnicos registrados en este estado."}
                  </p>
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <footer className="flex flex-col gap-3 border-t border-slate-200 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm text-slate-500">
          Mostrando {firstResult}–{lastResult} de{" "}
          {result.total.toLocaleString("es-MX")} resultados
        </p>

        {result.totalPages > 1 && (
          <div className="flex items-center gap-2">
            {result.page > 1 ? (
              <PaginationLink
                href={getPageHref(result.page - 1)}
                label="Anterior"
                icon="previous"
              />
            ) : (
              <PaginationDisabled label="Anterior" icon="previous" />
            )}

            <span className="grid size-9 place-items-center rounded-lg bg-[var(--primary)] text-sm font-semibold text-white">
              {result.page}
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

type TableHeadingProps = {
  children: React.ReactNode;
  align?: "left" | "center";
};

function TableHeading({ children, align = "left" }: TableHeadingProps) {
  return (
    <th
      scope="col"
      className={`px-5 py-3 text-xs font-semibold uppercase tracking-wide text-slate-500 ${
        align === "center" ? "text-center" : "text-left"
      }`}
    >
      {children}
    </th>
  );
}

type TableCellProps = {
  children: React.ReactNode;
  align?: "left" | "center";
};

function TableCell({ children, align = "left" }: TableCellProps) {
  return (
    <td
      className={`px-5 py-4 align-middle text-sm ${
        align === "center" ? "text-center" : "text-left"
      }`}
    >
      {children}
    </td>
  );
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
