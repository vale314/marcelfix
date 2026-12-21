"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { formatQuotationRange } from "@/features/quotations/lib/reception-quotation";
import { aiQuotationPageSize, type PendingAiQuotationsPage } from "@/features/technician/quotations/lib/pending-ai-quotations";

const dates = new Intl.DateTimeFormat("es-MX", {
  dateStyle: "medium", timeStyle: "short", timeZone: "America/Mexico_City",
});

export function WorkshopAiQuotationRequests({ data, page, errorMessage }: {
  data: PendingAiQuotationsPage | null;
  page: number;
  errorMessage?: string;
}) {
  const router = useRouter();
  useEffect(() => {
    let lastRefresh = 0;
    const refresh = () => {
      if (document.visibilityState === "hidden" || Date.now() - lastRefresh < 5_000) return;
      lastRefresh = Date.now();
      router.refresh();
    };
    const timer = window.setInterval(refresh, 30_000);
    window.addEventListener("focus", refresh);
    return () => { window.clearInterval(timer); window.removeEventListener("focus", refresh); };
  }, [router]);

  const pages = Math.max(1, Math.ceil((data?.total ?? 0) / aiQuotationPageSize));
  return <section aria-labelledby="ai-quotation-requests" className="mt-6 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
    <div className="border-b border-slate-200 px-5 py-4">
      <div className="flex items-center justify-between gap-3">
        <h2 id="ai-quotation-requests" className="font-semibold text-slate-900">Recepciones con cotización por AI</h2>
        {data && <span className="rounded-full bg-blue-50 px-3 py-1 text-xs font-medium text-blue-700">{data.total} pendientes</span>}
      </div>
      <p className="mt-2 text-sm text-slate-500">Confirma los precios antes de que la sucursal envíe el equipo al taller.</p>
    </div>
    {errorMessage ? <div className="p-5"><p role="alert" className="text-sm text-red-700">{errorMessage}</p><button type="button" onClick={() => router.refresh()} className="mt-3 rounded text-sm font-semibold text-primary focus-visible:ring-2 focus-visible:ring-primary">Reintentar</button></div>
      : !data || data.requests.length === 0 ? <p className="p-5 text-sm text-slate-500">{page > 1 ? "No hay solicitudes en esta página." : "Sin recepciones pendientes de validación."}</p>
        : <div className="divide-y divide-slate-200">{data.requests.map(request => <article key={request.folioId} className="p-5">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
            <div><h3 className="font-semibold text-slate-900">{request.folio} <span className="ml-2 inline-flex rounded-full bg-blue-50 px-2 py-1 text-xs font-semibold text-blue-700">Cotización por AI</span></h3>
              <p className="mt-2 text-sm text-slate-700">{request.equipment.brand} {request.equipment.model}</p>
              <p className="mt-1 text-xs text-slate-500">Sucursal: {request.branchName} · Recibido: {dates.format(new Date(request.createdAt))}</p>
            </div>
            <Link href={`/tecnico/cotizaciones/recepciones-ia/${request.folioId}`} className="inline-flex h-10 shrink-0 items-center justify-center rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2">Cotizar ahora</Link>
          </div>
          <ul className="mt-4 space-y-2">{request.repairs.map(repair => <li key={repair.repairId} className="rounded-lg bg-slate-50 p-3 text-sm"><p className="font-medium text-slate-800">{repair.subfolio} · {repair.repairTypeName}</p><p className="mt-1 text-blue-700">{formatQuotationRange(repair)}</p></li>)}</ul>
        </article>)}</div>}
    {data && (pages > 1 || page > 1) && <nav aria-label="Páginas de recepciones con AI" className="flex items-center justify-between border-t border-slate-200 p-5 text-sm">
      {page > 1 ? <Link href={`/tecnico/cotizaciones?iaPage=${page - 1}`} className="rounded font-semibold text-primary focus-visible:ring-2 focus-visible:ring-primary">Anterior</Link> : <span />}
      <span className="text-slate-500">Página {page} de {pages}</span>
      {page < pages ? <Link href={`/tecnico/cotizaciones?iaPage=${page + 1}`} className="rounded font-semibold text-primary focus-visible:ring-2 focus-visible:ring-primary">Siguiente</Link> : <span />}
    </nav>}
  </section>;
}
