import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { WorkshopAiQuotationForm } from "@/features/technician/quotations/components/workshop-ai-quotation-form";
import { getWorkshopAiQuotation } from "@/features/technician/quotations/queries/get-workshop-ai-quotations";

export const metadata: Metadata = { title: "Validar cotización por AI" };

export default async function WorkshopAiQuotationPage({ params }: { params: Promise<{ folioId: string }> }) {
  const { folioId } = await params;
  const result = await getWorkshopAiQuotation(folioId);
  if (!result) redirect("/tecnico/login");
  return <main className="px-4 py-6 lg:px-8 lg:py-8"><div className="mx-auto max-w-6xl">
    {result.status === "success" ? <WorkshopAiQuotationForm request={result.data} /> : <section className="space-y-4 rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
      <h1 className="text-xl font-semibold text-slate-900">{result.status === "not_found" ? "Solicitud no disponible" : "No fue posible consultar la solicitud"}</h1>
      <p role={result.status === "error" ? "alert" : "status"} className="text-sm text-slate-600">{result.status === "error" ? result.message : "Esta recepción ya fue cotizada o no está pendiente de validación."}</p>
      <Link href="/tecnico/cotizaciones" className="inline-flex rounded text-sm font-semibold text-primary focus-visible:ring-2 focus-visible:ring-primary">Volver a solicitudes</Link>
    </section>}
  </div></main>;
}
