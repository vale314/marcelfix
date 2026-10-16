"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { KeyRound, LoaderCircle, X } from "lucide-react";
import { useEffect, useRef, useState, type FormEvent } from "react";

import { deliverCustomerEquipment, receiveBranchEquipment, registerCustomerSettlement } from "@/features/employee/deliveries/actions/customer-delivery-actions";
import {
  DELIVERY_PAYMENT_METHODS, initialDeliveryActionState,
  type CustomerDeliveryDetail, type DeliveryActionState, type DeliveryConfirmation,
  type DeliveryOperation, type DeliveryPaymentMethod,
} from "@/features/employee/deliveries/lib/customer-deliveries";
import { folioMoney } from "@/features/employee/repairs/lib/folio-quotation-presentation";

type Props = {
  data: CustomerDeliveryDetail;
  operation: DeliveryOperation;
  paymentMethod: DeliveryPaymentMethod;
  observations: string;
  physicallyConfirmed: boolean;
  onClose: () => void;
  onSaved: (confirmation: DeliveryConfirmation) => void;
};

export function CustomerDeliveryDialog({ data, operation, paymentMethod, observations, physicallyConfirmed, onClose, onSaved }: Props) {
  const router = useRouter();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const submittingRef = useRef(false);
  const [pending, setPending] = useState(false);
  const [nip, setNip] = useState("");
  const [state, setState] = useState<DeliveryActionState>(initialDeliveryActionState);
  useEffect(() => {
    const dialog = dialogRef.current;
    if (dialog && !dialog.open) dialog.showModal();
    return () => { if (dialog?.open) dialog.close(); };
  }, []);
  function close() { if (!submittingRef.current) { setNip(""); onClose(); } }
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submittingRef.current || state.refreshRequired || state.sessionExpired) return;
    submittingRef.current = true;
    setPending(true);
    const form = new FormData(event.currentTarget);
    try {
      const action = operation === "payment" ? registerCustomerSettlement : operation === "delivery" ? deliverCustomerEquipment : receiveBranchEquipment;
      const result = await action(initialDeliveryActionState, form);
      setState(result);
      setNip("");
      if (result.status === "success" && result.confirmation) onSaved(result.confirmation);
    } catch {
      setNip("");
      setState({ ...initialDeliveryActionState, status: "error", refreshRequired: true,
        message: "La conexión se interrumpió. Actualiza el equipo y revisa el resultado antes de repetir la operación." });
    } finally { submittingRef.current = false; setPending(false); }
  }
  const title = operation === "payment" ? "Confirmar liquidación" : operation === "delivery" ? "Confirmar entrega" : "Confirmar recepción";
  return (
    <dialog ref={dialogRef} aria-labelledby="customer-delivery-dialog-title" aria-describedby="customer-delivery-dialog-description"
      onCancel={event => { event.preventDefault(); close(); }}
      className="fixed inset-0 m-auto max-h-[90dvh] w-[calc(100%_-_2rem)] max-w-md overflow-y-auto rounded-2xl border-0 bg-white p-0 text-slate-900 shadow-xl backdrop:bg-slate-950/50">
      <header className="flex items-center justify-between gap-3 border-b border-slate-200 p-5">
        <h2 id="customer-delivery-dialog-title" className="flex items-center gap-2 text-lg font-bold"><KeyRound aria-hidden="true" className="size-5 text-primary" />{title}</h2>
        <button type="button" disabled={pending} onClick={close} aria-label="Cerrar confirmación" className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 disabled:opacity-50"><X aria-hidden="true" className="size-5" /></button>
      </header>
      <form onSubmit={submit} className="space-y-5 p-5">
        <p id="customer-delivery-dialog-description" className="text-sm leading-6 text-slate-600">Ingresa el NIP del empleado que {operation === "payment" ? "registra el pago" : operation === "delivery" ? "entrega el equipo al cliente" : "recibe físicamente el equipo en sucursal"}. Esta operación quedará en su auditoría.</p>
        <div className="rounded-xl bg-slate-50 p-4 text-sm">
          <p className="font-mono font-semibold text-primary">{data.folio}</p>
          <p className="mt-1 font-semibold text-slate-900">{data.equipmentName}</p>
          <p className="mt-1 text-slate-500">{data.customerName}</p>
          {operation === "payment" && data.totals && <p className="mt-3 border-t border-slate-200 pt-3 font-semibold">{folioMoney(data.totals.balanceCents)} · {DELIVERY_PAYMENT_METHODS.find(method => method.value === paymentMethod)?.label}</p>}
          {operation === "delivery" && observations && <p className="mt-3 whitespace-pre-wrap break-words border-t border-slate-200 pt-3 text-slate-600">{observations}</p>}
        </div>
        <input type="hidden" name="folioId" value={data.id} />
        <input type="hidden" name="transferId" value={data.transferId ?? ""} />
        <input type="hidden" name="revision" value={JSON.stringify(data.revision)} />
        <input type="hidden" name="paymentMethod" value={paymentMethod} />
        <input type="hidden" name="physicalConfirmation" value={String(physicallyConfirmed)} />
        <input type="hidden" name="observations" value={observations} />
        <div>
          <label htmlFor="delivery-employee-nip" className="block text-sm font-semibold">NIP del empleado</label>
          <input id="delivery-employee-nip" name="employeeNip" type="password" inputMode="numeric" autoComplete="off" autoFocus
            required pattern="[0-9]{4}" maxLength={4} value={nip} disabled={pending || state.refreshRequired || state.sessionExpired}
            onChange={event => setNip(event.target.value.replace(/\D/g, "").slice(0,4))}
            aria-invalid={Boolean(state.nipError)} aria-describedby={state.nipError ? "delivery-nip-error" : undefined}
            className="mt-2 h-12 w-full rounded-lg border border-slate-300 px-4 text-center text-xl tracking-[0.6em] outline-none focus:border-primary focus:ring-2 focus:ring-primary/20 disabled:bg-slate-100" />
          {state.nipError && <p id="delivery-nip-error" className="mt-2 text-xs text-red-700">{state.nipError}</p>}
        </div>
        {state.status === "error" && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm leading-6 text-red-700">{state.message}</p>}
        {state.sessionExpired ? <Link href="/empleado/login" className="inline-flex min-h-11 w-full items-center justify-center rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground">Iniciar sesión</Link>
          : state.refreshRequired ? <button type="button" onClick={() => { router.refresh(); close(); }} className="min-h-11 w-full rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground">Actualizar y revisar equipo</button>
            : <button type="submit" disabled={pending || nip.length !== 4} className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50">{pending && <LoaderCircle aria-hidden="true" className="size-4 animate-spin" />}{pending ? "Guardando…" : title}</button>}
        <button type="button" disabled={pending} onClick={close} className="min-h-11 w-full rounded-lg border border-slate-300 px-4 text-sm font-semibold text-slate-600 hover:bg-slate-50 disabled:opacity-50">Cancelar</button>
      </form>
    </dialog>
  );
}
