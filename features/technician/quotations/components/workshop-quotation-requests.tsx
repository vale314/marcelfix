"use client";

import Link from "next/link";

import { getQuotationRequestReference } from "@/features/quotations/lib/live-quotation-protocol";
import { useWorkshopQuotations } from "@/features/technician/quotations/components/workshop-quotations-provider";

const dateFormatter = new Intl.DateTimeFormat("es-MX", {
  day: "2-digit",
  month: "short",
  hour: "2-digit",
  minute: "2-digit",
});

const connectionPresentation = {
  connecting: {
    label: "Conectando",
    className: "border-amber-200 bg-amber-50 text-amber-800",
    dotClassName: "bg-amber-500",
    emptyTitle: "Conectando con las solicitudes",
    emptyDescription: "Espera a que el estado indique Conectado.",
  },
  connected: {
    label: "Conectado",
    className: "border-emerald-200 bg-emerald-50 text-emerald-800",
    dotClassName: "bg-emerald-500",
    emptyTitle: "Sin solicitudes pendientes",
    emptyDescription:
      "Las solicitudes de cotización de las sucursales aparecerán aquí.",
  },
  disconnected: {
    label: "Sin conexión",
    className: "border-red-200 bg-red-50 text-red-800",
    dotClassName: "bg-red-500",
    emptyTitle: "Conexión interrumpida",
    emptyDescription:
      "Las solicitudes nuevas aparecerán cuando se restablezca la conexión.",
  },
};

export function WorkshopQuotationRequests() {
  const { requests, connectionStatus, errorMessage } = useWorkshopQuotations();

  const connection = connectionPresentation[connectionStatus];

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            Solicitudes de cotización
          </h1>

          <p className="mt-2 text-sm text-slate-500">
            Cotizaciones en vivo solicitadas por las sucursales.
          </p>
        </div>

        <div
          role="status"
          className={[
            "inline-flex items-center gap-2 self-start rounded-full border px-3 py-1.5 text-xs font-medium",
            connection.className,
          ].join(" ")}
        >
          <span
            aria-hidden="true"
            className={["size-2 rounded-full", connection.dotClassName].join(
              " ",
            )}
          />

          {connection.label}
        </div>
      </div>

      {errorMessage && (
        <div
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
        >
          {errorMessage}
        </div>
      )}

      <section
        aria-labelledby="pending-quotation-requests"
        className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm"
      >
        <div className="flex items-center justify-between gap-4 border-b border-slate-200 px-5 py-4">
          <h2
            id="pending-quotation-requests"
            className="text-base font-semibold text-slate-900"
          >
            Solicitudes pendientes
          </h2>

          <span
            role="status"
            className="shrink-0 rounded-full bg-slate-100 px-3 py-1 text-xs font-medium text-slate-600"
          >
            {requests.length}{" "}
            {requests.length === 1 ? "pendiente" : "pendientes"}
          </span>
        </div>

        {requests.length === 0 ? (
          <div className="px-5 py-12 text-center">
            <h3 className="text-sm font-semibold text-slate-900">
              {connection.emptyTitle}
            </h3>

            <p className="mt-2 text-sm text-slate-500">
              {connection.emptyDescription}
            </p>
          </div>
        ) : (
          <div className="divide-y divide-slate-200">
            {requests.map(({ request }) => {
              const titleId = `quotation-request-${request.requestId}`;

              const equipmentFields = [
                {
                  label: "Número de modelo",
                  value: request.equipment.modelNumber,
                },
                {
                  label: "Capacidad",
                  value: request.equipment.capacity,
                },
                {
                  label: "Color",
                  value: request.equipment.color,
                },
                {
                  label: "IMEI",
                  value: request.equipment.imei,
                },
                {
                  label: "Número de serie",
                  value: request.equipment.serialNumber,
                },
              ];

              return (
                <article
                  key={request.requestId}
                  aria-labelledby={titleId}
                  className="px-5 py-5"
                >
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                    <div className="min-w-0">
                      <h3 id={titleId} className="font-semibold text-slate-900">
                        {getQuotationRequestReference(request.requestId)}
                      </h3>

                      <p className="mt-1 break-words text-sm text-slate-700">
                        {request.equipment.brand} {request.equipment.model}
                      </p>

                      <p className="mt-1 text-xs text-slate-500">
                        Sucursal: {request.branchName}
                      </p>
                    </div>

                    <div className="flex flex-col gap-3 sm:shrink-0 sm:items-end">
                      <dl className="space-y-1 text-xs text-slate-500 sm:text-right">
                        <div>
                          <dt className="inline font-medium">Solicitada: </dt>
                          <dd className="inline">
                            {dateFormatter.format(new Date(request.createdAt))}
                          </dd>
                        </div>

                        <div>
                          <dt className="inline font-medium">Vence: </dt>
                          <dd className="inline">
                            {dateFormatter.format(new Date(request.expiresAt))}
                          </dd>
                        </div>
                      </dl>

                      <Link
                        href={`/tecnico/cotizaciones/${request.requestId}`}
                        aria-label={`Cotizar ahora: ${getQuotationRequestReference(request.requestId)}`}
                        className="inline-flex h-10 items-center justify-center rounded-lg bg-primary px-4 text-sm font-semibold text-white! transition hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
                      >
                        Cotizar ahora
                      </Link>
                    </div>
                  </div>

                  <details className="mt-4">
                    <summary className="cursor-pointer rounded-md text-sm font-medium text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2">
                      Ver equipo y reparaciones ({request.repairs.length})
                    </summary>

                    <div className="space-y-5 pt-4">
                      <dl className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                        {equipmentFields.map((field) => (
                          <div key={field.label}>
                            <dt className="text-xs font-medium text-slate-500">
                              {field.label}
                            </dt>

                            <dd className="mt-1 break-words text-sm text-slate-900">
                              {field.value || "No indicado"}
                            </dd>
                          </div>
                        ))}
                      </dl>

                      <div>
                        <h4 className="text-sm font-semibold text-slate-900">
                          Descripción general
                        </h4>

                        <p className="mt-2 whitespace-pre-wrap break-words text-sm text-slate-600">
                          {request.equipment.generalDescription}
                        </p>
                      </div>

                      <div>
                        <h4 className="text-sm font-semibold text-slate-900">
                          Reparaciones solicitadas
                        </h4>

                        <ol className="mt-3 space-y-3">
                          {request.repairs.map((repair, index) => (
                            <li
                              key={repair.repairTypeId}
                              className="rounded-lg bg-slate-50 p-4"
                            >
                              <p className="text-sm font-semibold text-slate-900">
                                {index + 1}. {repair.repairTypeName}
                              </p>

                              <p className="mt-1 text-xs text-slate-500">
                                {repair.categoryName}
                              </p>

                              <p className="mt-2 whitespace-pre-wrap break-words text-sm text-slate-600">
                                {repair.problemDescription}
                              </p>
                            </li>
                          ))}
                        </ol>
                      </div>
                    </div>
                  </details>
                </article>
              );
            })}
          </div>
        )}
      </section>

      <p className="text-xs text-slate-500">
        Mantén esta pantalla abierta para recibir solicitudes en vivo.
      </p>
    </div>
  );
}
