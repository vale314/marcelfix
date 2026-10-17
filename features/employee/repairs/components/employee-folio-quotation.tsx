import { Coins, Info } from "lucide-react";

import {
  folioMoney,
  folioMoneyRange,
  getFolioFinancialPresentation,
} from "@/features/employee/repairs/lib/folio-quotation-presentation";

import {
  REPAIR_STATES,
  isRejectedRepair,
  type EmployeeFolioRepair,
  type EmployeeFolioSummary,
} from "@/features/employee/repairs/lib/folio-summary";

import Link from "next/link";

type EmployeeFolioQuotationProps = {
  data: EmployeeFolioSummary;
  folioHref?: string;
};

type EmployeeFolioQuotationPriceProps = {
  repair: EmployeeFolioRepair;
  quotationComplete: boolean;
};

export function EmployeeFolioQuotationPrice({
  repair,
  quotationComplete,
}: EmployeeFolioQuotationPriceProps) {
  if (!quotationComplete) {
    return <p className="text-sm text-slate-500">Por confirmar</p>;
  }

  const { price } = repair;

  const excluded =
    isRejectedRepair(repair.state) || price.quotationState === "rechazada";

  return (
    <div className="space-y-1">
      <p className="whitespace-nowrap font-semibold text-slate-900">
        {folioMoneyRange(price.minimumCents, price.maximumCents)}
      </p>

      {price.source === "estimate" && (
        <p className="text-xs text-violet-600">Estimación IA</p>
      )}

      {price.quotationState === "pendiente" && (
        <p className="text-xs text-amber-700">Pendiente de autorización</p>
      )}

      {price.quotationState === "rechazada" && (
        <p className="text-xs text-red-700">Cotización rechazada</p>
      )}

      {price.extraCents !== null && price.extraState === "autorizada" && (
        <p className="text-xs text-slate-500">
          Incluye adicional de {folioMoney(price.extraCents)}.
        </p>
      )}

      {price.extraCents !== null && price.extraState === "pendiente" && (
        <p className="text-xs text-amber-700">
          Adicional pendiente: {folioMoney(price.extraCents)}. No incluido.
        </p>
      )}

      {price.extraState === "rechazada" && (
        <p className="text-xs text-red-700">Recotización rechazada</p>
      )}

      {excluded && (
        <p className="text-xs text-slate-500">Excluida del total económico.</p>
      )}
    </div>
  );
}

export function EmployeeFolioQuotationView({
  data,
  folioHref = `/empleado/reparaciones/${data.id}`,
}: EmployeeFolioQuotationProps) {
  const financial = getFolioFinancialPresentation(data.repairs, data.payment);

  const quotationComplete = financial.mode !== "incomplete";
  const isAi = financial.mode === "ai";

  const origin = quotationComplete
    ? {
        label: isAi ? "IA" : "Técnico",
        className: isAi
          ? "bg-violet-50 text-violet-700"
          : "bg-blue-50 text-blue-700",
      }
    : {
        label: "Por confirmar",
        className: "bg-slate-100 text-slate-600",
      };

  return (
    <div className="space-y-6">
      <section
        aria-labelledby="folio-financial-title"
        className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6"
      >
        <header className="flex items-center gap-3 border-b border-slate-200 pb-4">
          <Coins aria-hidden="true" className="size-5 text-primary" />

          <h2
            id="folio-financial-title"
            className="text-lg font-semibold text-slate-950"
          >
            Resumen económico
          </h2>
        </header>

        <dl className="mt-5 grid gap-6 md:grid-cols-3">
          <div>
            <dt className="text-sm text-slate-500">{financial.totalLabel}</dt>

            <dd className="mt-2 text-xl font-semibold text-slate-950">
              {financial.totalValue}
            </dd>
          </div>

          <div>
            <dt className="text-sm text-slate-500">Anticipo recibido</dt>

            <dd className="mt-2 text-xl font-semibold text-slate-950">
              {folioMoney(data.payment.advanceCents)}
            </dd>

            {data.payment.settlementCents > 0 && (
              <dd className="mt-2 text-xs text-slate-500">
                Liquidación recibida: {folioMoney(data.payment.settlementCents)}
              </dd>
            )}
          </div>

          <div>
            <dt className="text-sm text-slate-500">{financial.balanceLabel}</dt>

            <dd className="mt-2 text-xl font-semibold text-slate-950">
              {financial.balanceValue}
            </dd>
          </div>
        </dl>

        <p className="mt-4 text-xs text-slate-400">Importes en MXN.</p>

        {isAi && (
          <p className="mt-4 flex items-start gap-2 rounded-lg bg-violet-50 px-3 py-3 text-sm leading-6 text-violet-700">
            <Info aria-hidden="true" className="mt-0.5 size-4 shrink-0" />

            <span>
              Presupuesto estimado por IA. El equipo debe permanecer en sucursal
              hasta que el técnico cotice todas las reparaciones.
            </span>
          </p>
        )}

        {!quotationComplete && (
          <p
            role="alert"
            className="mt-4 rounded-lg bg-amber-50 px-3 py-3 text-sm leading-6 text-amber-800"
          >
            La cotización del equipo está incompleta. El total y los importes se
            mostrarán cuando todas las reparaciones tengan una estimación de IA
            o todas estén cotizadas por el técnico. El equipo debe permanecer en
            sucursal hasta completar la cotización técnica.
          </p>
        )}

        {data.payment.pendingExtras > 0 && (
          <p className="mt-3 text-xs leading-5 text-amber-700">
            Los adicionales pendientes de autorización aún no están incluidos en
            el total.
          </p>
        )}
      </section>

      <section
        aria-labelledby="folio-quotation-repairs-title"
        className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm"
      >
        <h2
          id="folio-quotation-repairs-title"
          className="border-b border-slate-200 px-5 py-4 text-base font-semibold text-slate-950"
        >
          Cotización por reparación
        </h2>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[900px] text-left text-sm">
            <caption className="sr-only">
              Cotizaciones de los subfolios del equipo {data.folio}.
            </caption>

            <thead className="border-b border-slate-200 bg-slate-50 text-xs text-slate-500">
              <tr>
                {[
                  "Subfolio",
                  "Reparación",
                  "Cotización",
                  "Origen",
                  "Estado",
                  "Acción",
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
                    colSpan={6}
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

                      <td className="max-w-xs px-5 py-5">
                        <p className="font-medium text-slate-900">
                          {repair.repairTypeName}
                        </p>

                        <p className="mt-1 text-xs text-slate-500">
                          {repair.categoryName}
                        </p>
                      </td>

                      <td className="px-5 py-5">
                        <EmployeeFolioQuotationPrice
                          repair={repair}
                          quotationComplete={quotationComplete}
                        />
                      </td>

                      <td className="px-5 py-5">
                        <span
                          className={`inline-flex whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-semibold ${origin.className}`}
                        >
                          {origin.label}
                        </span>
                      </td>

                      <td className="px-5 py-5">
                        <span
                          className={`inline-flex whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-semibold ${state.className}`}
                        >
                          {state.label}
                        </span>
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

        <p className="border-t border-slate-200 px-5 py-4 text-xs leading-5 text-slate-500">
          El total excluye las reparaciones rechazadas. Los adicionales de
          recotización se suman únicamente cuando están autorizados.
        </p>
      </section>
    </div>
  );
}
