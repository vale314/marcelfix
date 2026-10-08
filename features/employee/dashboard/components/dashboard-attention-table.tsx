import { Inbox } from "lucide-react";

import type {
  EmployeeDashboardAttentionItem,
  EmployeeDashboardAttentionStatus,
} from "@/features/employee/dashboard/queries/get-employee-dashboard";

type DashboardAttentionTableProps = {
  items: EmployeeDashboardAttentionItem[];
};

const dateTimeFormatter = new Intl.DateTimeFormat("es-MX", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "America/Mexico_City",
});

const statusInformation: Record<
  EmployeeDashboardAttentionStatus,
  {
    label: string;
    action: string;
    className: string;
  }
> = {
  en_sucursal: {
    label: "En sucursal",
    action: "Preparar traslado",
    className: "bg-blue-50 text-blue-700",
  },
  esperando_cliente: {
    label: "Esperando autorización",
    action: "Registrar respuesta",
    className: "bg-amber-50 text-amber-700",
  },
  listo_para_entregar: {
    label: "Listo para entregar",
    action: "Realizar entrega",
    className: "bg-emerald-50 text-emerald-700",
  },
};

export function DashboardAttentionTable({
  items,
}: DashboardAttentionTableProps) {
  return (
    <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
      <header className="border-b border-slate-200 px-6 py-5">
        <h2 className="text-lg font-semibold text-slate-950">
          Requieren atención
        </h2>

        <p className="mt-1 text-sm text-slate-500">
          Equipos con acciones pendientes en esta sucursal.
        </p>
      </header>

      {items.length === 0 ? (
        <EmptyAttentionState />
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[820px] text-left">
            <thead className="bg-slate-50">
              <tr className="border-b border-slate-200">
                <TableHeading>Folio</TableHeading>
                <TableHeading>Cliente</TableHeading>
                <TableHeading>Equipo</TableHeading>
                <TableHeading>Estado</TableHeading>
                <TableHeading>Actualización</TableHeading>
                <TableHeading align="right">Acción</TableHeading>
              </tr>
            </thead>

            <tbody className="divide-y divide-slate-100">
              {items.map((item) => {
                const status = statusInformation[item.status];

                return (
                  <tr key={item.id} className="transition hover:bg-slate-50/70">
                    <TableCell>
                      <span className="font-mono text-sm font-semibold text-slate-950">
                        {item.folio}
                      </span>
                    </TableCell>

                    <TableCell>
                      <span className="font-medium text-slate-800">
                        {item.customerName}
                      </span>
                    </TableCell>

                    <TableCell>
                      <span className="text-slate-600">{item.device}</span>
                    </TableCell>

                    <TableCell>
                      <span
                        className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${status.className}`}
                      >
                        {status.label}
                      </span>
                    </TableCell>

                    <TableCell>
                      <span className="whitespace-nowrap text-slate-500">
                        {dateTimeFormatter.format(new Date(item.updatedAt))}
                      </span>
                    </TableCell>

                    <TableCell align="right">
                      <span className="whitespace-nowrap text-sm font-semibold text-[var(--primary)]">
                        {status.action}
                      </span>
                    </TableCell>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

type TableHeadingProps = {
  children: React.ReactNode;
  align?: "left" | "right";
};

function TableHeading({ children, align = "left" }: TableHeadingProps) {
  return (
    <th
      scope="col"
      className={`px-6 py-3 text-xs font-semibold uppercase tracking-wide text-slate-500 ${
        align === "right" ? "text-right" : "text-left"
      }`}
    >
      {children}
    </th>
  );
}

type TableCellProps = {
  children: React.ReactNode;
  align?: "left" | "right";
};

function TableCell({ children, align = "left" }: TableCellProps) {
  return (
    <td
      className={`px-6 py-4 text-sm ${
        align === "right" ? "text-right" : "text-left"
      }`}
    >
      {children}
    </td>
  );
}

function EmptyAttentionState() {
  return (
    <div className="flex min-h-64 flex-col items-center justify-center px-6 py-12 text-center">
      <div className="grid size-12 place-items-center rounded-full bg-slate-100 text-slate-500">
        <Inbox aria-hidden="true" className="size-6" strokeWidth={1.8} />
      </div>

      <h3 className="mt-4 text-sm font-semibold text-slate-950">
        No hay equipos pendientes
      </h3>

      <p className="mt-1 max-w-sm text-sm leading-6 text-slate-500">
        Los equipos que requieran alguna acción aparecerán en este apartado.
      </p>
    </div>
  );
}
