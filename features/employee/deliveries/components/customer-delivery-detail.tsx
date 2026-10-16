"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, Check, CheckCircle2, CreditCard, FileText, MessageCircle, PackageCheck, Smartphone, UserRound, Wrench } from "lucide-react";
import { useState, type ReactNode } from "react";

import { CustomerDeliveryDialog } from "@/features/employee/deliveries/components/customer-delivery-dialog";
import { DeliveryPaymentBadge } from "@/features/employee/deliveries/components/customer-delivery-list";
import {
  DELIVERY_PAYMENT_METHODS, deliveryRevisionKey, deliverySectionHref,
  type CustomerDeliveryDetail, type DeliveryConfirmation, type DeliveryOperation, type DeliveryPaymentMethod,
} from "@/features/employee/deliveries/lib/customer-deliveries";
import { folioMoney } from "@/features/employee/repairs/lib/folio-quotation-presentation";
import { REPAIR_STATES } from "@/features/employee/repairs/lib/folio-summary";
import { formatTransferDate } from "@/features/employee/transfers/lib/transfer-presentation";

function Section({ title, icon, children }: { title: string; icon: ReactNode; children: ReactNode }) {
  return <section className="min-w-0 rounded-xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6"><h2 className="flex items-center gap-2 text-base font-semibold text-slate-950"><span className="text-primary">{icon}</span>{title}</h2><div className="mt-4">{children}</div></section>;
}
function Amount({ label, cents, emphasis = false }: { label: string; cents: number | null; emphasis?: boolean }) {
  return <div className={`flex items-center justify-between gap-4 py-2.5 ${emphasis ? "border-t border-slate-200 pt-4 font-bold text-slate-950" : "text-sm text-slate-500"}`}><dt>{label}</dt><dd className={emphasis ? "text-xl" : "font-semibold text-slate-900"}>{cents === null ? "Por confirmar" : folioMoney(cents)}</dd></div>;
}
function Completed({ data, confirmation }: { data: CustomerDeliveryDetail; confirmation: DeliveryConfirmation | null }) {
  const receiving = data.section === "receipt";
  const date = confirmation?.occurredAt ?? (receiving ? data.branchReceivedAt : data.deliveredAt);
  const employee = confirmation?.employeeName ?? (receiving ? data.branchReceivedBy : data.deliveredBy);
  return <section className="mx-auto max-w-2xl rounded-2xl border border-slate-200 bg-white px-6 py-10 text-center shadow-sm sm:px-12">
    <span className="mx-auto grid size-20 place-items-center rounded-full bg-emerald-50 text-emerald-600"><CheckCircle2 aria-hidden="true" className="size-11" /></span>
    <h1 className="mt-6 text-2xl font-bold text-slate-950">{receiving ? "Equipo recibido en sucursal" : "Equipo entregado"}</h1>
    <p className="mt-2 text-sm leading-6 text-slate-500">{receiving ? "La llegada quedó confirmada. El equipo ya está disponible en Entregas." : "La entrega al cliente quedó registrada correctamente."}</p>
    <dl className="mt-7 divide-y divide-slate-100 rounded-xl border border-slate-200 px-5 text-left text-sm">
      {[["Folio",data.folio],["Equipo",data.equipmentName],["Cliente",data.customerName],["Sucursal",data.branchName],
        [receiving ? "Recibido por" : "Entregado por",employee ?? "Empleado no disponible"],
        ["Fecha",date ? formatTransferDate(date) : "Sin fecha"]].map(([label,value]) => <div key={label} className="flex justify-between gap-5 py-3.5"><dt className="shrink-0 text-slate-500">{label}</dt><dd className="break-words text-right font-semibold text-slate-900">{value}</dd></div>)}
    </dl>
    {!receiving && data.deliveryNotes && <p className="mt-5 whitespace-pre-wrap break-words rounded-lg bg-slate-50 p-4 text-left text-sm leading-6 text-slate-600">{data.deliveryNotes}</p>}
    <div className="mt-7 flex flex-col justify-center gap-3 sm:flex-row">
      {receiving && <Link href={`/empleado/entregas/${data.id}`} className="inline-flex min-h-11 items-center justify-center rounded-lg bg-primary px-5 text-sm font-semibold text-primary-foreground">Ir a liquidar / entregar</Link>}
      <Link href={deliverySectionHref(data.section)} className={`inline-flex min-h-11 items-center justify-center gap-2 rounded-lg px-5 text-sm font-semibold ${receiving ? "border border-slate-300 text-slate-700" : "bg-primary text-primary-foreground"}`}><ArrowLeft aria-hidden="true" className="size-4" />{receiving ? "Volver a recibir equipos" : "Volver a entregas"}</Link>
    </div>
  </section>;
}

export function CustomerDeliveryDetailView({ data }: { data: CustomerDeliveryDetail }) {
  const router = useRouter();
  const [operation, setOperation] = useState<DeliveryOperation | null>(null);
  const [paymentMethod, setPaymentMethod] = useState<DeliveryPaymentMethod>("efectivo");
  const [observations, setObservations] = useState("");
  const [physicallyConfirmed, setPhysicallyConfirmed] = useState(false);
  const [confirmation, setConfirmation] = useState<DeliveryConfirmation | null>(null);
  const [paidRevision, setPaidRevision] = useState("");
  const receiving = data.section === "receipt";
  const totals = data.totals;
  const refreshingPayment = paidRevision !== "" && paidRevision === deliveryRevisionKey(data.revision);
  const canDeliver = receiving ? Boolean(data.transferId) : Boolean(totals?.confirmed && totals.balanceCents === 0 && !refreshingPayment);
  const payment = data.payments.find(p => p.type === "liquidacion");
  const digits = data.customerPhone.replace(/\D/g, "");
  const phone = digits.length === 10 ? `52${digits}` : digits;
  const whatsapp = /^[1-9]\d{10,14}$/.test(phone) ? `https://wa.me/${phone}` : null;
  const sectionHref = deliverySectionHref(data.section);
  function saved(result: DeliveryConfirmation) {
    setOperation(null);
    setConfirmation(result);
    if (result.operation === "payment") setPaidRevision(deliveryRevisionKey(data.revision));
    router.refresh();
  }
  if ((receiving && (data.branchReceivedAt || confirmation?.operation === "receipt"))
    || (!receiving && (data.deliveredAt || confirmation?.operation === "delivery"))) {
    return <Completed data={data} confirmation={confirmation} />;
  }
  return <div className="space-y-6">
    <header className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
      <div><nav aria-label="Ruta de navegación" className="text-xs text-slate-500"><Link href={sectionHref} className="hover:text-primary hover:underline">{receiving ? "Recibir equipo" : "Entregas"}</Link><span aria-hidden="true" className="px-2">/</span><span aria-current="page" className="font-mono text-slate-800">{data.folio}</span></nav><h1 className="mt-3 text-2xl font-bold tracking-tight text-slate-950">{receiving ? "Recibir equipo del taller" : "Entrega de equipo"}</h1><p className="mt-2 text-sm text-slate-500">{receiving ? "Revisa el equipo y confirma su llegada física a sucursal." : "Revisa el saldo y confirma la entrega al cliente."}</p></div>
      <Link href={sectionHref} className="inline-flex min-h-10 items-center justify-center gap-2 self-start rounded-lg border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-600 hover:bg-slate-50"><ArrowLeft aria-hidden="true" className="size-4" />{receiving ? "Volver a recibir equipos" : "Volver a entregas"}</Link>
    </header>
    {confirmation?.operation === "payment" && <p role="status" className="flex items-start gap-3 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm leading-6 text-emerald-800"><CheckCircle2 aria-hidden="true" className="mt-0.5 size-5 shrink-0" /><span>Liquidación de <strong>{folioMoney(confirmation.amountCents)}</strong> registrada por <strong>{confirmation.employeeName}</strong>. {refreshingPayment ? "Actualizando el saldo…" : "Ya puedes confirmar la entrega con el NIP del empleado que la realiza."}</span></p>}
    <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_350px]">
      <div className="min-w-0 space-y-5">
        {!receiving && totals && <Section title="Resumen de pago" icon={<CreditCard aria-hidden="true" className="size-5" />}>
          <div className="grid gap-5 sm:grid-cols-[minmax(0,1fr)_220px]"><dl><Amount label="Total final" cents={totals.confirmed ? totals.totalCents : null} /><Amount label="Anticipo registrado" cents={totals.advanceCents} /><Amount label="Liquidación registrada" cents={totals.settlementCents} /><Amount label="Saldo pendiente" cents={totals.confirmed ? totals.balanceCents : null} emphasis />{totals.confirmed && totals.creditCents > 0 && <Amount label="Saldo a favor" cents={totals.creditCents} />}</dl><div className={`rounded-xl p-5 ${!totals.confirmed ? "bg-red-50" : totals.balanceCents > 0 ? "bg-orange-50" : "bg-emerald-50"}`}><DeliveryPaymentBadge totals={totals} /><p className="mt-4 text-xs leading-5 text-slate-600">{!totals.confirmed ? "Falta una cotización final autorizada o resolver un adicional. Revisa las reparaciones." : totals.balanceCents > 0 ? "Registra el importe pendiente antes de entregar el equipo." : totals.creditCents > 0 ? "Los pagos registrados superan el total final del equipo." : "El equipo está liquidado y listo para entregar."}</p></div></div>
          {totals.confirmed && totals.balanceCents > 0 && !payment && <div className="mt-5 flex flex-col gap-3 border-t border-slate-200 pt-5 sm:flex-row sm:items-end"><div className="flex-1"><label htmlFor="delivery-payment-method" className="block text-xs font-semibold text-slate-600">Método de pago</label><select id="delivery-payment-method" value={paymentMethod} disabled={refreshingPayment} onChange={event => setPaymentMethod(event.target.value as DeliveryPaymentMethod)} className="mt-2 h-11 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm">{DELIVERY_PAYMENT_METHODS.map(method => <option key={method.value} value={method.value}>{method.label}</option>)}</select></div><button type="button" disabled={refreshingPayment} onClick={() => setOperation("payment")} className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-primary px-5 text-sm font-semibold text-primary-foreground disabled:opacity-50"><CreditCard aria-hidden="true" className="size-4" />{refreshingPayment ? "Actualizando…" : `Liquidar ${folioMoney(totals.balanceCents)}`}</button></div>}
          {payment && <p className="mt-5 border-t border-slate-200 pt-4 text-xs leading-6 text-slate-500">Liquidación registrada por <strong className="font-semibold text-slate-700">{payment.employee ?? "Empleado no disponible"}</strong> el {formatTransferDate(payment.date)} · {DELIVERY_PAYMENT_METHODS.find(method => method.value === payment.method)?.label}.</p>}
          {payment && totals.balanceCents > 0 && <p role="alert" className="mt-3 rounded-lg bg-red-50 p-3 text-sm text-red-700">El folio ya tiene una liquidación y aún muestra saldo pendiente. Solicita revisión al administrador antes de entregar.</p>}
          {refreshingPayment && <button type="button" onClick={() => router.refresh()} className="mt-4 text-sm font-semibold text-primary hover:underline">Actualizar saldo</button>}
        </Section>}
        <Section title="Reparaciones del equipo" icon={<Wrench aria-hidden="true" className="size-5" />}>
          <div className="overflow-x-auto"><table className="w-full min-w-[480px] text-left text-sm"><thead className="border-b border-slate-200 text-xs text-slate-500"><tr><th scope="col" className="pb-3 pr-3 font-medium">Subfolio / servicio</th><th scope="col" className="pb-3 pr-3 font-medium">Estado</th><th scope="col" className="pb-3 text-right font-medium">Total</th></tr></thead><tbody className="divide-y divide-slate-100">{data.repairs.map(repair => <tr key={repair.id}><td className="py-4 pr-3"><Link href={`${sectionHref}/${data.id}/reparaciones/${repair.id}`} className="font-mono text-xs font-semibold text-primary hover:underline">{repair.subfolio}</Link><p className="mt-2 font-medium text-slate-900">{repair.name}</p><p className="mt-1 text-xs text-slate-500">{repair.categoryName}</p></td><td className="py-4 pr-3"><span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${REPAIR_STATES[repair.state].className}`}>{REPAIR_STATES[repair.state].label}</span>{repair.excluded && <p className="mt-2 text-xs text-slate-500">Sin cargo</p>}</td><td className="py-4 text-right font-semibold text-slate-800">{repair.priceCents === null ? <span className="text-xs text-red-700">Por confirmar</span> : folioMoney(repair.priceCents)}</td></tr>)}</tbody></table></div>
        </Section>
        <div className="grid gap-5 md:grid-cols-2"><Section title="Cliente" icon={<UserRound aria-hidden="true" className="size-5" />}><p className="break-words text-sm font-semibold text-slate-900">{data.customerName}</p><p className="mt-2 text-sm text-slate-500">{data.customerPhone}</p>{whatsapp && <a href={whatsapp} target="_blank" rel="noopener noreferrer" className="mt-4 inline-flex min-h-10 items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 text-sm font-semibold text-emerald-700 hover:bg-emerald-100"><MessageCircle aria-hidden="true" className="size-4" />Contactar por WhatsApp</a>}</Section><Section title="Equipo" icon={<Smartphone aria-hidden="true" className="size-5" />}><p className="break-words text-sm font-semibold text-slate-900">{data.equipmentName}</p><p className="mt-2 text-xs leading-6 text-slate-500">Color: {data.color || "No indicado"}{data.capacity && <> · {data.capacity}</>}{data.imeiLastFour && <> · IMEI: ····{data.imeiLastFour}</>}</p><p className="mt-3 font-mono text-xs font-semibold text-primary">{data.folio}</p><p className="mt-2 text-xs text-slate-500">{data.branchName}</p></Section></div>
        <Section title="Notas del servicio" icon={<FileText aria-hidden="true" className="size-5" />}><h3 className="text-xs font-semibold text-slate-500">Reporte del cliente</h3><p className="mt-2 whitespace-pre-wrap break-words text-sm leading-6 text-slate-700">{data.description}</p><div className="mt-5 space-y-4 border-t border-slate-200 pt-5">{data.repairs.map(repair => <div key={repair.id}><p className="text-xs font-semibold text-slate-900">{repair.subfolio} · {repair.name}</p><p className="mt-2 whitespace-pre-wrap break-words text-sm leading-6 text-slate-600">{repair.diagnosis || "Sin diagnóstico registrado."}</p></div>)}</div></Section>
      </div>
      <aside className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6 xl:sticky xl:top-6">
        <span className="inline-flex rounded-full bg-teal-50 px-2.5 py-1 text-xs font-semibold text-teal-700">{receiving ? "En tránsito a sucursal" : "Listo para entregar"}</span>
        <h2 className="mt-5 flex items-center gap-2 text-lg font-bold text-slate-950"><PackageCheck aria-hidden="true" className="size-5 text-primary" />{receiving ? "Confirmar llegada" : "Entregar al cliente"}</h2>
        <p className="mt-3 text-sm leading-6 text-slate-500">{receiving ? "Confirma que recibiste el equipo y sus accesorios. La recepción se registrará con el NIP del empleado." : "Verifica el equipo y sus accesorios con el cliente. La entrega se registrará con el NIP del empleado que la realiza."}</p>
        {receiving ? <p className="mt-5 rounded-lg bg-slate-50 p-3 text-xs leading-6 text-slate-600">Enviado por el taller: {formatTransferDate(data.date)}.<br />Destino: {data.branchName}.</p> : <div className="mt-5"><label htmlFor="delivery-observations" className="block text-sm font-semibold text-slate-700">Observaciones de entrega <span className="font-normal text-slate-400">(opcional)</span></label><textarea id="delivery-observations" rows={4} maxLength={1000} value={observations} onChange={event => setObservations(event.target.value)} placeholder="Accesorios entregados o comentarios relevantes…" className="mt-2 w-full resize-y rounded-lg border border-slate-300 p-3 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/20" /><p className="mt-1 text-right text-xs text-slate-400">{observations.length}/1,000</p></div>}
        <label className={`mt-5 flex items-start gap-3 rounded-lg border p-3 text-sm leading-6 ${canDeliver ? "cursor-pointer border-slate-200 text-slate-700" : "border-slate-100 bg-slate-50 text-slate-400"}`}><input type="checkbox" checked={physicallyConfirmed} disabled={!canDeliver} onChange={event => setPhysicallyConfirmed(event.target.checked)} className="mt-1 size-4 shrink-0 accent-primary" /><span>{receiving ? "Confirmo que el equipo y sus accesorios llegaron físicamente a esta sucursal." : "Confirmo que entrego físicamente el equipo y sus accesorios al cliente."}</span></label>
        {!receiving && !canDeliver && <p className="mt-3 text-xs leading-5 text-orange-700">{refreshingPayment ? "Espera a que se actualice el saldo." : totals?.confirmed ? "Liquida el saldo antes de confirmar la entrega." : "Revisa el presupuesto final antes de continuar."}</p>}
        <button type="button" disabled={!canDeliver || !physicallyConfirmed} onClick={() => setOperation(receiving ? "receipt" : "delivery")} className="mt-5 inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-40"><Check aria-hidden="true" className="size-4" />{receiving ? "Confirmar recepción" : "Confirmar entrega"}</button>
      </aside>
    </div>
    {operation && <CustomerDeliveryDialog data={data} operation={operation} paymentMethod={paymentMethod}
      observations={observations} physicallyConfirmed={physicallyConfirmed} onClose={() => setOperation(null)} onSaved={saved} />}
  </div>;
}
