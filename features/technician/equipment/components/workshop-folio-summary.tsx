import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";

import { EmployeeFolioEquipmentView } from "@/features/employee/repairs/components/employee-folio-equipment";
import { EmployeeFolioPhysicalConditionView } from "@/features/employee/repairs/components/employee-folio-physical-condition";
import { EmployeeFolioQuotationPrice } from "@/features/employee/repairs/components/employee-folio-quotation";
import type { EmployeeFolioPhysicalCondition } from "@/features/employee/repairs/lib/folio-physical-condition";
import type { EmployeeFolioSummary } from "@/features/employee/repairs/lib/folio-summary";
import type { EmployeeFolioSecurity } from "@/features/employee/repairs/lib/folio-security";
import {
  folioMoney,
  getFolioFinancialPresentation,
} from "@/features/employee/repairs/lib/folio-quotation-presentation";
import { GLOBAL_FOLIO_STATES } from "@/features/technician/equipment/lib/equipment-list";
import { WorkshopFolioSecurityView } from "@/features/technician/equipment/components/workshop-folio-security";
import {
  REPAIR_STATES,
  type WorkshopFolioSummary,
} from "@/features/technician/equipment/lib/folio-summary";

export type WorkshopFolioTab = "resumen" | "equipo" | "estado-fisico" | "seguridad";

type WorkshopFolioSummaryProps = {
  physicalCondition?: EmployeeFolioPhysicalCondition | null;
} & (
  | {
      data: WorkshopFolioSummary;
      activeTab?: WorkshopFolioTab;
      security?: EmployeeFolioSecurity | null;
      preview?: undefined;
    }
  | {
      data: EmployeeFolioSummary;
      activeTab?: Exclude<WorkshopFolioTab, "seguridad">;
      security?: never;
      preview: { sentAt: string; problemDescription: string };
    }
);

const dateFormatter = new Intl.DateTimeFormat("es-MX", {
  day: "2-digit",
  month: "short",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  timeZone: "America/Mexico_City",
});

function formatDate(value: string) {
  const date = new Date(value);

  return Number.isNaN(date.getTime())
    ? "Sin fecha"
    : dateFormatter.format(date);
}

function SummaryCard({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  return (
    <section className="min-w-0 rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
      <h2 className="border-b border-slate-100 pb-3 text-sm font-semibold text-slate-950">
        {title}
      </h2>

      <div className="mt-4 space-y-3 text-sm">{children}</div>
    </section>
  );
}

function SummaryAmount({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-start justify-between gap-3">
      <span className="text-xs text-slate-500">{label}</span>

      <span className="text-right text-xs font-semibold text-slate-900">
        {value}
      </span>
    </div>
  );
}

export function WorkshopFolioSummaryView({
  data,
  activeTab = "resumen",
  physicalCondition = null,
  security = null,
  preview,
}: WorkshopFolioSummaryProps) {
  const globalState = GLOBAL_FOLIO_STATES[data.state];
  const incoming = preview !== undefined;
  const listHref = incoming ? "/tecnico/proximos" : "/tecnico/equipos";
  const folioHref = `${listHref}/${data.id}`;
  const visibleTab = incoming && activeTab === "seguridad" ? "resumen" : activeTab;
  const workshopReceivedAt = "workshopReceivedAt" in data ? data.workshopReceivedAt : null;

  const financial = getFolioFinancialPresentation(data.repairs, data.payment);

  const availableTabs = [
    {
      key: "resumen",
      label: "Resumen",
      href: folioHref,
    },
    {
      key: "equipo",
      label: "Equipo",
      href: `${folioHref}?tab=equipo`,
    },
    {
      key: "estado-fisico",
      label: "Estado físico",
      href: `${folioHref}?tab=estado-fisico`,
    },
    {
      key: "seguridad",
      label: "Seguridad",
      href: `${folioHref}?tab=seguridad`,
    },
  ].filter((tab) => !incoming || tab.key !== "seguridad");

  const stateCounts = Object.entries(REPAIR_STATES)
    .map(([state, presentation]) => ({
      state,
      ...presentation,
      count: data.repairs.filter((repair) => repair.state === state).length,
    }))
    .filter((item) => item.count > 0);

  return (
    <div className="space-y-6">
      <Link
        href={listHref}
        className="inline-flex items-center gap-2 rounded text-sm font-medium text-slate-500 transition hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
      >
        <ArrowLeft aria-hidden="true" className="size-4" />
        {incoming ? "Volver a próximos equipos" : "Volver a equipos"}
      </Link>

      <header>
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="font-mono text-2xl font-bold tracking-tight text-slate-950">
            {data.folio}
          </h1>

          <span
            className={`rounded-full px-3 py-1 text-xs font-semibold ${globalState.className}`}
          >
            {globalState.label}
          </span>
        </div>

        <p className="mt-2 break-words text-sm font-medium text-slate-700">
          {data.equipmentName}
        </p>

        <p className="mt-1 break-words text-sm text-slate-500">
          Cliente: {data.customerName}
        </p>

        <p className="mt-1 text-xs text-slate-500">
          Sucursal de origen: {data.branchName}
        </p>
      </header>

      {incoming && (
        <p className="rounded-xl border border-violet-200 bg-violet-50 px-4 py-3 text-sm leading-6 text-violet-800">
          Equipo en tránsito al taller. Esta vista es de consulta; la recepción física se confirma desde Recibir equipo.
        </p>
      )}

      <nav
        aria-label="Secciones del equipo"
        className="flex gap-6 overflow-x-auto border-b border-slate-200"
      >
        {availableTabs.map((tab) => (
          <Link
            key={tab.key}
            href={tab.href}
            scroll={false}
            prefetch={false}
            aria-current={visibleTab === tab.key ? "page" : undefined}
            className={`shrink-0 border-b-2 pb-3 text-sm transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary ${visibleTab === tab.key
                ? "border-primary font-semibold text-primary"
                : "border-transparent text-slate-500 hover:text-primary"
              }`}
          >
            {tab.label}
          </Link>
        ))}
      </nav>

      {visibleTab === "estado-fisico" ? (
        physicalCondition ? (
          <EmployeeFolioPhysicalConditionView
            key={data.id}
            folio={data.folio}
            data={physicalCondition}
          />
        ) : (
          <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
            No fue posible mostrar el estado físico. Actualiza la página e inténtalo nuevamente.
          </p>
        )
      ) : visibleTab === "seguridad" ? (
        security ? (
          <WorkshopFolioSecurityView key={data.id} folioId={data.id} data={security} />
        ) : (
          <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
            No fue posible mostrar la seguridad del equipo. Actualiza la página e inténtalo nuevamente.
          </p>
        )
      ) : visibleTab === "equipo" ? (
        data.equipment ? (
          <EmployeeFolioEquipmentView
            folio={data.folio}
            equipment={data.equipment}
          />
        ) : (
          <p
            role="alert"
            className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
          >
            No fue posible mostrar los datos del equipo. Actualiza la página e
            inténtalo nuevamente.
          </p>
        )
      ) : (
        <>
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
            <SummaryCard title="Cliente">
              <p className="break-words font-medium text-slate-900">
                {data.customerName}
              </p>

              <p className="text-slate-500">{data.customerPhone}</p>
            </SummaryCard>

            <SummaryCard title="Equipo">
              <p className="break-words font-medium text-slate-900">
                {data.equipmentName}
              </p>

              <p className="text-slate-500">
                Color: {data.color || "No indicado"}
              </p>

              <p className="text-slate-500">
                IMEI:{" "}
                {data.imeiLastFour
                  ? `•••••••••••${data.imeiLastFour}`
                  : "No indicado"}
              </p>
            </SummaryCard>

            <SummaryCard title="Resumen de reparaciones">
              <SummaryAmount
                label="Total de reparaciones"
                value={String(data.repairs.length)}
              />

              {stateCounts.map((item) => (
                <div
                  key={item.state}
                  className="flex items-start justify-between gap-3 text-xs"
                >
                  <span className="text-slate-500">{item.label}</span>

                  <span
                    className={`rounded-full px-2 py-0.5 font-semibold ${item.className}`}
                  >
                    {item.count}
                  </span>
                </div>
              ))}
            </SummaryCard>

            <SummaryCard title="Resumen de pago">
              <SummaryAmount
                label={financial.totalLabel}
                value={financial.totalValue}
              />

              <SummaryAmount
                label="Anticipo recibido"
                value={folioMoney(data.payment.advanceCents)}
              />

              {data.payment.settlementCents > 0 && (
                <SummaryAmount
                  label="Liquidación recibida"
                  value={folioMoney(data.payment.settlementCents)}
                />
              )}

              <SummaryAmount
                label={financial.balanceLabel}
                value={financial.balanceValue}
              />

              <p className="text-xs text-slate-400">Importes en MXN.</p>

              {financial.mode === "incomplete" && (
                <p className="text-xs leading-5 text-amber-700">
                  El presupuesto se mostrará cuando todas las reparaciones
                  tengan una estimación de IA o todas estén cotizadas por el
                  técnico.
                </p>
              )}

              {data.payment.pendingExtras > 0 && (
                <p className="text-xs leading-5 text-amber-700">
                  Los adicionales pendientes de autorización aún no están
                  incluidos en el total.
                </p>
              )}
            </SummaryCard>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            <SummaryCard title="Recepción en sucursal">
              <p className="text-slate-700">
                Empleado que recibió:{" "}
                <span className="font-medium text-slate-900">
                  {data.receivedBy || "No registrado"}
                </span>
              </p>

              <p className="text-slate-500">
                Fecha y hora:{" "}
                <time dateTime={data.receivedAt}>
                  {formatDate(data.receivedAt)}
                </time>
              </p>

              <p className="text-slate-500">Sucursal: {data.branchName}</p>
            </SummaryCard>

            {preview ? (
              <SummaryCard title="Envío al taller">
                <p className="text-slate-700">Pendiente de recepción física.</p>
                <p className="text-slate-500">
                  Enviado: <time dateTime={preview.sentAt}>{formatDate(preview.sentAt)}</time>
                </p>
                <p className="text-slate-500">Origen: {data.branchName}</p>
              </SummaryCard>
            ) : (
              <SummaryCard title="Llegada al taller">
                <p className="text-slate-700">Recepción del traslado confirmada.</p>
                {workshopReceivedAt && (
                  <p className="text-slate-500">
                    Fecha y hora: <time dateTime={workshopReceivedAt}>{formatDate(workshopReceivedAt)}</time>
                  </p>
                )}
              </SummaryCard>
            )}
          </div>

          {preview && (
            <SummaryCard title="Descripción adicional del problema">
              <p className="whitespace-pre-wrap break-words leading-6 text-slate-700">
                {preview.problemDescription.trim() || "Sin observaciones adicionales."}
              </p>
            </SummaryCard>
          )}

          <section
            aria-labelledby="workshop-folio-repairs-title"
            className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm"
          >
            <h2
              id="workshop-folio-repairs-title"
              className="border-b border-slate-200 px-5 py-4 text-sm font-semibold text-slate-950"
            >
              Reparaciones del equipo
            </h2>

            <div className="overflow-x-auto">
              <table className="w-full min-w-[1050px] text-left text-sm">
                <caption className="sr-only">
                  Subfolios y estado individual de las reparaciones de{" "}
                  {data.folio}.
                </caption>

                <thead className="border-b border-slate-200 bg-slate-50 text-xs text-slate-500">
                  <tr>
                    {[
                      "Subfolio",
                      "Categoría",
                      "Problema / Reparación",
                      "Estado",
                      "Cotización",
                      "Última actualización",
                      ...(!incoming ? ["Acciones"] : []),
                    ].map((column) => (
                      <th
                        key={column}
                        scope="col"
                        className="px-5 py-4 font-medium"
                      >
                        {column}
                      </th>
                    ))}
                  </tr>
                </thead>

                <tbody className="divide-y divide-slate-200">
                  {data.repairs.length === 0 ? (
                    <tr>
                      <td
                        colSpan={incoming ? 6 : 7}
                        className="px-5 py-10 text-center text-slate-500"
                      >
                        Este equipo todavía no tiene reparaciones registradas.
                      </td>
                    </tr>
                  ) : (
                    data.repairs.map((repair) => {
                      const state = REPAIR_STATES[repair.state];

                      return (
                        <tr
                          key={repair.id}
                          className="align-top hover:bg-slate-50/60"
                        >
                          <td className="whitespace-nowrap px-5 py-5 font-mono text-xs font-semibold text-primary">
                            {repair.subfolio}
                          </td>

                          <td className="px-5 py-5 text-slate-600">
                            {repair.categoryName}
                          </td>

                          <td className="max-w-sm px-5 py-5">
                            <p className="font-medium text-slate-900">
                              {repair.repairTypeName}
                            </p>

                            <p className="mt-1 whitespace-pre-wrap break-words text-xs leading-5 text-slate-500">
                              {repair.problemDescription}
                            </p>
                          </td>

                          <td className="px-5 py-5">
                            <span
                              className={`inline-flex whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-semibold ${state.className}`}
                            >
                              {state.label}
                            </span>
                          </td>

                          <td className="px-5 py-5">
                            <EmployeeFolioQuotationPrice
                              repair={repair}
                              quotationComplete={
                                financial.mode !== "incomplete"
                              }
                            />
                          </td>

                          <td className="whitespace-nowrap px-5 py-5 text-xs text-slate-500">
                            <time dateTime={repair.updatedAt}>
                              {formatDate(repair.updatedAt)}
                            </time>
                          </td>

                          {!incoming && <td className="px-5 py-5">
                            <Link
                              href={`/tecnico/equipos/${data.id}/reparaciones/${repair.id}`}
                              prefetch={false}
                              aria-label={`Ver detalle de ${repair.subfolio}`}
                              className="inline-flex whitespace-nowrap rounded-lg border border-blue-200 px-3 py-2 text-xs font-semibold text-primary hover:bg-blue-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                            >
                              Ver detalle
                            </Link>
                          </td>}
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>

            <p className="border-t border-slate-200 px-5 py-4 text-xs text-slate-500">
              Cada subfolio corresponde a una reparación específica de este
              equipo.
            </p>
          </section>
        </>
      )}
    </div>
  );
}
