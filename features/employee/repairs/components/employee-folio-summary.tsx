"use client";

import {
  ArrowLeft,
  ChevronDown,
  LoaderCircle,
  MessageCircle,
  Printer,
} from "lucide-react";
import Link from "next/link";
import { useState, type ReactNode } from "react";

import {
  openReceptionPdf,
  type ReceptionPrintDocument,
} from "@/features/employee/reception/lib/reception-printing";

import { EmployeeFolioEquipmentView } from "@/features/employee/repairs/components/employee-folio-equipment";
import { EmployeeFolioPhysicalConditionView } from "@/features/employee/repairs/components/employee-folio-physical-condition";
import { EmployeeFolioSecurityView } from "@/features/employee/repairs/components/employee-folio-security";

import {
  EmployeeFolioQuotationPrice,
  EmployeeFolioQuotationView,
} from "@/features/employee/repairs/components/employee-folio-quotation";

import type { EmployeeFolioPhysicalCondition } from "@/features/employee/repairs/lib/folio-physical-condition";
import type {
  EmployeeFolioSecurity,
  FolioSecurityField,
  RevealFolioSecurityResult,
} from "@/features/employee/repairs/lib/folio-security";

import {
  folioMoney,
  getFolioFinancialPresentation,
} from "@/features/employee/repairs/lib/folio-quotation-presentation";

import {
  REPAIR_STATES,
  type EmployeeFolioSummary,
} from "@/features/employee/repairs/lib/folio-summary";

import { GLOBAL_FOLIO_STATES } from "@/features/employee/repairs/lib/repair-list";
import { getEmployeeFolioTicket } from "@/features/printing/actions/get-folio-ticket";
import type { FolioTicketResult } from "@/features/printing/lib/folio-ticket";

type EmployeeFolioSummaryProps = {
  data: EmployeeFolioSummary;
  navigation?: { listHref: string; listLabel: string; folioHref: string };
  revealSecurityFieldAction?: (folioId: string, field: FolioSecurityField) => Promise<RevealFolioSecurityResult>;
  loadTicketAction?: (folioId: string) => Promise<FolioTicketResult>;

  activeTab?:
    | "resumen"
    | "equipo"
    | "cotizacion"
    | "estado-fisico"
    | "seguridad";

  physicalCondition?: EmployeeFolioPhysicalCondition | null;
  security?: EmployeeFolioSecurity | null;
};

const dateFormatter = new Intl.DateTimeFormat("es-MX", {
  day: "2-digit",
  month: "short",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  timeZone: "America/Mexico_City",
});

const printDocuments: Array<{
  kind: ReceptionPrintDocument;
  label: string;
}> = [
  { kind: "ticket", label: "Imprimir ticket" },
  { kind: "barcode", label: "Imprimir código de barras" },
  { kind: "qr", label: "Imprimir código QR" },
];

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
    <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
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

export function EmployeeFolioSummaryView({
  data,
  activeTab = "resumen",
  physicalCondition = null,
  security = null,
  navigation,
  revealSecurityFieldAction,
  loadTicketAction = getEmployeeFolioTicket,
}: EmployeeFolioSummaryProps) {
  const [printing, setPrinting] = useState<ReceptionPrintDocument | null>(null);

  const [printError, setPrintError] = useState<string | null>(null);

  const globalState = GLOBAL_FOLIO_STATES[data.state];
  const folioHref = navigation?.folioHref ?? `/empleado/reparaciones/${data.id}`;

  const financial = getFolioFinancialPresentation(data.repairs, data.payment);

  const digits = data.customerPhone.replace(/\D/g, "");

  const internationalPhone = digits.length === 10 ? `52${digits}` : digits;

  const whatsappHref = /^[1-9]\d{10,14}$/.test(internationalPhone)
    ? `https://wa.me/${internationalPhone}`
    : null;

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
      key: "cotizacion",
      label: "Cotización",
      href: `${folioHref}?tab=cotizacion`,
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
  ];

  const stateCounts = Object.entries(REPAIR_STATES)
    .map(([state, presentation]) => ({
      state,
      ...presentation,
      count: data.repairs.filter((repair) => repair.state === state).length,
    }))
    .filter((item) => item.count > 0);

  async function printDocument(kind: ReceptionPrintDocument) {
    if (printing) {
      return;
    }

    setPrintError(null);
    setPrinting(kind);

    try {
      const basicData = {
        branchName: data.branchName,
        folio: data.folio,
        repairs: data.repairs.map((repair) => ({
          subfolio: repair.subfolio,
          repairTypeName: repair.repairTypeName,
        })),
      };
      await openReceptionPdf(kind, kind === "ticket" ? async () => {
        const ticket = await loadTicketAction(data.id);
        if (ticket.status === "error") throw new Error(ticket.message);
        return { ...basicData, ticket: ticket.data };
      } : basicData);
    } catch (error) {
      setPrintError(
        error instanceof Error
          ? error.message
          : "No fue posible generar el PDF. Inténtalo nuevamente.",
      );
    } finally {
      setPrinting(null);
    }
  }

  return (
    <div className="space-y-6">
      <Link
        href={navigation?.listHref ?? "/empleado/reparaciones"}
        className="inline-flex items-center gap-2 text-sm font-medium text-slate-500 transition hover:text-primary"
      >
        <ArrowLeft aria-hidden="true" className="size-4" />
        {navigation?.listLabel ?? "Volver a reparaciones"}
      </Link>

      <header className="flex flex-col gap-5 sm:flex-row sm:items-start sm:justify-between">
        <div>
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

          <p className="mt-2 text-sm font-medium text-slate-700">
            {data.equipmentName}
          </p>

          <p className="mt-1 text-sm text-slate-500">
            Cliente: {data.customerName}
          </p>
        </div>

        <div className="flex flex-wrap items-start gap-3">
          <details className="relative">
            <summary className="inline-flex h-10 cursor-pointer list-none items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-700 hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary [&::-webkit-details-marker]:hidden">
              <Printer aria-hidden="true" className="size-4" />
              Acciones
              <ChevronDown aria-hidden="true" className="size-4" />
            </summary>

            <div className="absolute right-0 z-20 mt-2 w-60 overflow-hidden rounded-lg border border-slate-200 bg-white p-1 shadow-lg">
              {printDocuments.map((document) => (
                <button
                  key={document.kind}
                  type="button"
                  onClick={() => void printDocument(document.kind)}
                  disabled={printing !== null}
                  className="flex w-full items-center gap-2 rounded-md px-3 py-2.5 text-left text-sm text-slate-700 hover:bg-slate-50 disabled:cursor-wait disabled:opacity-60"
                >
                  {printing === document.kind && (
                    <LoaderCircle
                      aria-hidden="true"
                      className="size-4 animate-spin"
                    />
                  )}

                  {document.label}
                </button>
              ))}
            </div>
          </details>

          {whatsappHref && (
            <a
              href={whatsappHref}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex h-10 items-center gap-2 rounded-lg bg-emerald-600 px-4 text-sm font-semibold text-white! transition hover:bg-emerald-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 focus-visible:ring-offset-2"
            >
              <MessageCircle aria-hidden="true" className="size-4" />
              WhatsApp
            </a>
          )}
        </div>
      </header>

      {printError && (
        <p
          role="alert"
          className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
        >
          {printError}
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
            aria-current={activeTab === tab.key ? "page" : undefined}
            className={`shrink-0 border-b-2 pb-3 text-sm transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary ${
              activeTab === tab.key
                ? "border-primary font-semibold text-primary"
                : "border-transparent text-slate-500 hover:text-primary"
            }`}
          >
            {tab.label}
          </Link>
        ))}
      </nav>

      {activeTab === "equipo" ? (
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
      ) : activeTab === "cotizacion" ? (
        <EmployeeFolioQuotationView data={data} folioHref={folioHref} />
      ) : activeTab === "estado-fisico" ? (
        physicalCondition ? (
          <EmployeeFolioPhysicalConditionView
            folio={data.folio}
            data={physicalCondition}
          />
        ) : (
          <p
            role="alert"
            className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
          >
            No fue posible mostrar el estado físico. Actualiza la página e
            inténtalo nuevamente.
          </p>
        )
      ) : activeTab === "seguridad" ? (
        security ? (
          <EmployeeFolioSecurityView
            key={data.id}
            folioId={data.id}
            data={security}
            revealFieldAction={revealSecurityFieldAction}
          />
        ) : (
          <p
            role="alert"
            className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
          >
            No fue posible mostrar la seguridad del equipo. Actualiza la página
            e inténtalo nuevamente.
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
                <p className="text-xs text-amber-700">
                  El presupuesto se mostrará cuando todas las reparaciones
                  tengan una estimación de IA o todas estén cotizadas por el
                  técnico.
                </p>
              )}

              {data.payment.pendingExtras > 0 && (
                <p className="text-xs text-amber-700">
                  Los adicionales pendientes de autorización aún no están
                  incluidos en el total.
                </p>
              )}
            </SummaryCard>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            <SummaryCard title="Recepción del equipo">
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

            <SummaryCard title="Entrega del equipo">
              {data.deliveredAt ? (
                <>
                  <p className="text-slate-700">
                    Empleado que entregó:{" "}
                    <span className="font-medium text-slate-900">
                      {data.deliveredBy || "No registrado"}
                    </span>
                  </p>

                  <p className="text-slate-500">
                    Fecha y hora:{" "}
                    <time dateTime={data.deliveredAt}>
                      {formatDate(data.deliveredAt)}
                    </time>
                  </p>
                </>
              ) : (
                <p className="text-slate-500">Pendiente de entrega.</p>
              )}
            </SummaryCard>
          </div>

          <section
            aria-labelledby="equipment-repairs-title"
            className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm"
          >
            <h2
              id="equipment-repairs-title"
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
                      "Acciones",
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
                        colSpan={7}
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

                          <td className="px-5 py-5">
                            <Link
                              href={`${folioHref}/reparaciones/${repair.id}`}
                              prefetch={false}
                              aria-label={`Ver detalle de ${repair.subfolio}`}
                              className="inline-flex items-center justify-center whitespace-nowrap rounded-lg border border-blue-200 bg-blue-50 px-3 py-2 text-xs font-semibold text-primary transition hover:bg-blue-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
                            >
                              Ver detalle
                            </Link>
                          </td>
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
