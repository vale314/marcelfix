"use client";

import Link from "next/link";
import { BellRing, X } from "lucide-react";
import { useState } from "react";

import { getQuotationRequestReference } from "@/features/quotations/lib/live-quotation-protocol";
import { useWorkshopQuotations } from "@/features/technician/quotations/components/workshop-quotations-provider";

export function WorkshopQuotationNotification() {
  const { requests } = useWorkshopQuotations();

  const [dismissedRequestIds, setDismissedRequestIds] = useState<string[]>([]);

  const visibleRequests = requests.filter(
    ({ request }) => !dismissedRequestIds.includes(request.requestId),
  );

  const currentRequest = visibleRequests[0];

  if (!currentRequest) {
    return null;
  }

  const { request } = currentRequest;
  const reference = getQuotationRequestReference(request.requestId);
  const equipmentName = [request.equipment.brand, request.equipment.model].join(
    " ",
  );

  const additionalRequests = visibleRequests.length - 1;

  function dismissNotification() {
    setDismissedRequestIds((previous) =>
      previous.includes(request.requestId)
        ? previous
        : [...previous, request.requestId],
    );
  }

  return (
    <aside
      aria-label="Avisos de cotización"
      className="fixed right-4 top-20 z-40 w-[calc(100%-2rem)] max-w-sm lg:right-6"
    >
      <div className="rounded-xl border border-red-200 bg-white p-4 shadow-lg">
        <div className="flex items-start gap-3">
          <div className="grid size-9 shrink-0 place-items-center rounded-lg bg-red-50 text-red-600">
            <BellRing aria-hidden="true" className="size-5" />
          </div>

          <div
            role="status"
            aria-live="polite"
            aria-atomic="true"
            className="min-w-0 flex-1"
          >
            <p className="text-sm font-semibold text-slate-900">
              Nueva solicitud de cotización
            </p>

            <p className="mt-1 break-words text-sm text-slate-700">
              {equipmentName}
            </p>

            <p className="mt-1 break-words text-xs text-slate-500">
              {reference} · {request.branchName}
            </p>
          </div>

          <button
            type="button"
            onClick={dismissNotification}
            aria-label={`Cerrar aviso de ${reference}`}
            className="grid size-8 shrink-0 place-items-center rounded-lg text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          >
            <X aria-hidden="true" className="size-4" />
          </button>
        </div>

        <Link
          href={`/tecnico/cotizaciones/${request.requestId}`}
          onClick={dismissNotification}
          className="mt-4 flex min-h-10 items-center justify-center rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
        >
          Cotizar ahora
        </Link>

        {additionalRequests > 0 && (
          <p className="mt-3 text-center text-xs text-slate-500">
            Hay {additionalRequests}{" "}
            {additionalRequests === 1 ? "solicitud" : "solicitudes"} más por
            revisar.
          </p>
        )}
      </div>
    </aside>
  );
}
