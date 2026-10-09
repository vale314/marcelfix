"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowLeft, LoaderCircle } from "lucide-react";

import { WorkshopQuotationForm } from "@/features/technician/quotations/components/workshop-quotation-form";
import { useWorkshopQuotations } from "@/features/technician/quotations/components/workshop-quotations-provider";

export default function WorkshopQuotationDetailPage() {
  const { requestId } = useParams<{ requestId: string }>();

  const { requests, connectionStatus, errorMessage } = useWorkshopQuotations();

  const quotationRequest = requests.find(
    ({ request }) => request.requestId === requestId,
  );

  const isConnecting = connectionStatus === "connecting";
  const isDisconnected = connectionStatus === "disconnected";

  return (
    <main className="px-4 py-6 lg:px-8 lg:py-8">
      <div className="mx-auto max-w-6xl">
        {quotationRequest ? (
          <WorkshopQuotationForm quotationRequest={quotationRequest} />
        ) : (
          <div className="space-y-6">
            <Link
              href="/tecnico/cotizaciones"
              className="inline-flex items-center gap-2 text-sm text-slate-500 hover:text-slate-900"
            >
              <ArrowLeft aria-hidden="true" className="size-4" />
              Volver a solicitudes
            </Link>

            <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
              {isConnecting ? (
                <div role="status" className="flex items-center gap-3">
                  <LoaderCircle
                    aria-hidden="true"
                    className="size-5 animate-spin text-primary"
                  />

                  <p className="text-sm text-slate-600">
                    Conectando con las solicitudes del taller...
                  </p>
                </div>
              ) : (
                <>
                  <h1 className="text-xl font-semibold text-slate-900">
                    {isDisconnected
                      ? "Conexión interrumpida"
                      : "Solicitud no disponible"}
                  </h1>

                  <p className="mt-2 text-sm text-slate-500">
                    {isDisconnected
                      ? "Revisa tu conexión para recibir las solicitudes."
                      : "Esta solicitud no está disponible en esta sesión. Vuelve a solicitudes para continuar."}
                  </p>
                </>
              )}

              {errorMessage && (
                <p
                  role="alert"
                  className="mt-4 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700"
                >
                  {errorMessage}
                </p>
              )}
            </section>
          </div>
        )}
      </div>
    </main>
  );
}
