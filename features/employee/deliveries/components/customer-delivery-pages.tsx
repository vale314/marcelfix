import Link from "next/link";
import { notFound, redirect } from "next/navigation";

import { CustomerDeliveryDetailView } from "@/features/employee/deliveries/components/customer-delivery-detail";
import { CustomerDeliveryList } from "@/features/employee/deliveries/components/customer-delivery-list";
import { deliverySectionHref, type DeliverySection } from "@/features/employee/deliveries/lib/customer-deliveries";
import { getEmployeeDeliveryDetail, getEmployeeDeliveryList } from "@/features/employee/deliveries/queries/get-employee-deliveries";
import { EmployeeRepairDetailView } from "@/features/employee/repairs/components/employee-repair-detail";
import type { RepairListFilterInput } from "@/features/employee/repairs/lib/repair-list";
import { getEmployeeRepairDetail } from "@/features/employee/repairs/queries/get-employee-repair-detail";

function DetailError({ section, message }: { section: DeliverySection; message: string }) {
  return <main className="px-4 py-6 lg:px-8 lg:py-8"><div className="mx-auto max-w-7xl space-y-5"><h1 className="text-2xl font-bold text-slate-950">Detalle del equipo</h1><p role="alert" className="rounded-xl border border-red-200 bg-red-50 p-5 text-sm text-red-700">{message}</p><Link href={deliverySectionHref(section)} className="text-sm font-semibold text-primary hover:underline">Volver a {section === "delivery" ? "entregas" : "recibir equipos"}</Link></div></main>;
}

export async function CustomerDeliveryListPage({ input, section }: { input: RepairListFilterInput; section: DeliverySection }) {
  const result = await getEmployeeDeliveryList(input, section);
  if (!result) redirect("/empleado/login");
  return <main className="px-4 py-6 lg:px-8 lg:py-8"><div className="mx-auto max-w-7xl space-y-6"><header><h1 className="text-2xl font-bold tracking-tight text-slate-950">{section === "delivery" ? "Entregas" : "Recibir equipo"}</h1><p className="mt-2 text-sm text-slate-500">{section === "delivery" ? "Equipos recibidos en sucursal, listos para liquidar y entregar al cliente." : "Confirma la recepción física de los equipos que regresan del taller."}</p></header><CustomerDeliveryList key={JSON.stringify(result.filters)} result={result} /></div></main>;
}

export async function CustomerDeliveryDetailPage({ folioId, section }: { folioId: string; section: DeliverySection }) {
  const result = await getEmployeeDeliveryDetail(folioId, section);
  if (!result) redirect("/empleado/login");
  if (result.status === "not_found") notFound();
  if (result.status === "error") return <DetailError section={section} message={result.message} />;
  return <main className="px-4 py-6 lg:px-8 lg:py-8"><div className="mx-auto max-w-7xl"><CustomerDeliveryDetailView data={result.data} /></div></main>;
}

export async function CustomerDeliveryRepairPage({ folioId, repairId, section }: { folioId: string; repairId: string; section: DeliverySection }) {
  // El detalle se abre dentro de este flujo únicamente si el folio cumple sus reglas.
  const equipment = await getEmployeeDeliveryDetail(folioId, section);
  if (!equipment) redirect("/empleado/login");
  if (equipment.status === "not_found") notFound();
  if (equipment.status === "error") return <DetailError section={section} message={equipment.message} />;
  const result = await getEmployeeRepairDetail(folioId, repairId);
  if (!result) redirect("/empleado/login");
  if (result.status === "not_found") notFound();
  if (result.status === "error") return <DetailError section={section} message={result.message} />;
  const href = deliverySectionHref(section);
  // Un rechazo sin cotización en otro subfolio no oculta la cotización de este.
  const repairData = result.data.quotation
    ? { ...result.data, quotationMode: "technician" as const }
    : result.data;
  return <main className="px-4 py-6 lg:px-8 lg:py-8"><div className="mx-auto max-w-7xl"><EmployeeRepairDetailView data={repairData} readOnly
    navigation={{ listHref: href, listLabel: section === "delivery" ? "Entregas" : "Recibir equipo", folioHref: `${href}/${folioId}` }} /></div></main>;
}
