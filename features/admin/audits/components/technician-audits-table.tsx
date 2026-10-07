import { ClipboardList } from "lucide-react";
import type { ReactNode } from "react";

import { AuditsPagination } from "@/features/admin/audits/components/audits-pagination";
import type { ResolvedAuditsFilters } from "@/features/admin/audits/lib/resolve-audits-filters";
import type { TechnicianAuditsResult } from "@/features/admin/audits/queries/get-technician-audits";

type TechnicianAuditsTableProps = {
  result: TechnicianAuditsResult;
  filters: ResolvedAuditsFilters;
};

const dateTimeFormatter = new Intl.DateTimeFormat("es-MX", {
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
  hour: "numeric",
  minute: "2-digit",
  hour12: true,
  timeZone: "America/Mexico_City",
});

export function TechnicianAuditsTable({
  result,
  filters,
}: TechnicianAuditsTableProps) {
  return (
    <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
      <div className="overflow-x-auto">
        <table className="w-full min-w-[1000px] text-left">
          <thead className="bg-slate-50">
            <tr className="border-b border-slate-200">
              <TableHeading>Fecha y hora</TableHeading>
              <TableHeading>Técnico</TableHeading>
              <TableHeading>Acción</TableHeading>
              <TableHeading>Folio / Subfolio</TableHeading>
              <TableHeading>Detalle</TableHeading>
            </tr>
          </thead>

          <tbody className="divide-y divide-slate-100">
            {result.items.map((audit) => (
              <tr key={audit.id} className="transition hover:bg-slate-50">
                <TableCell>
                  <span className="whitespace-nowrap text-slate-600">
                    {formatDateTime(audit.createdAt)}
                  </span>
                </TableCell>

                <TableCell>
                  <span className="font-semibold text-slate-950">
                    {audit.technicianName}
                  </span>
                </TableCell>

                <TableCell>
                  <ActionBadge
                    actionCode={audit.actionCode}
                    label={audit.action}
                  />
                </TableCell>

                <TableCell>
                  <div className="whitespace-nowrap">
                    <p className="font-semibold text-slate-800">
                      {audit.folio}
                    </p>

                    <p className="mt-1 text-xs text-slate-500">
                      {audit.subfolio}
                    </p>
                  </div>
                </TableCell>

                <TableCell>
                  <p className="max-w-lg leading-6 text-slate-600">
                    {audit.detail}
                  </p>
                </TableCell>
              </tr>
            ))}

            {result.items.length === 0 && (
              <tr>
                <td colSpan={5} className="px-6 py-14 text-center">
                  <ClipboardList
                    aria-hidden="true"
                    className="mx-auto size-9 text-slate-300"
                    strokeWidth={1.5}
                  />

                  <p className="mt-3 font-semibold text-slate-700">
                    No se encontraron auditorías
                  </p>

                  <p className="mt-1 text-sm text-slate-500">
                    No existen acciones de técnicos que coincidan con los
                    filtros seleccionados.
                  </p>
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <AuditsPagination
        filters={filters}
        total={result.total}
        page={result.page}
        pageSize={result.pageSize}
        totalPages={result.totalPages}
      />
    </section>
  );
}

function formatDateTime(value: string) {
  return dateTimeFormatter.format(new Date(value)).replace(",", " ·");
}

type ActionBadgeProps = {
  actionCode: string;
  label: string;
};

function ActionBadge({ actionCode, label }: ActionBadgeProps) {
  return (
    <span
      className={`inline-flex whitespace-nowrap rounded-full px-3 py-1 text-xs font-semibold ${getActionClasses(
        actionCode,
      )}`}
    >
      {label}
    </span>
  );
}

function getActionClasses(actionCode: string) {
  switch (actionCode) {
    case "RECIBIO_EQUIPO":
      return "bg-blue-50 text-blue-700";
    case "ENVIO_EQUIPO":
      return "bg-teal-50 text-teal-700";
    case "COTIZO_REPARACION":
    case "RECOTIZO_REPARACION":
      return "bg-amber-50 text-amber-700";
    case "FINALIZO_REPARACION":
      return "bg-emerald-50 text-emerald-700";
    case "CANCELO_REPARACION":
      return "bg-red-50 text-red-700";
    default:
      return "bg-slate-100 text-slate-600";
  }
}

function TableHeading({ children }: { children: ReactNode }) {
  return (
    <th
      scope="col"
      className="px-5 py-3 text-xs font-semibold uppercase tracking-wide text-slate-500"
    >
      {children}
    </th>
  );
}

function TableCell({ children }: { children: ReactNode }) {
  return <td className="px-5 py-4 align-middle text-sm">{children}</td>;
}
