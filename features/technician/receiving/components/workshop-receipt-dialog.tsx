"use client";

import { CheckCircle2, LoaderCircle, X } from "lucide-react";
import Link from "next/link";
import { useActionState, useEffect, useRef, useState, type FormEvent } from "react";

import { REPAIR_STATES } from "@/features/employee/repairs/lib/folio-summary";
import { formatTransferDate, getTransferEquipmentName } from "@/features/employee/transfers/lib/transfer-presentation";
import { receiveWorkshopEquipment } from "@/features/technician/receiving/actions/receive-workshop-equipment";
import {
  initialReceiveWorkshopEquipmentState,
  uncertainWorkshopReceiptState,
  type ReceiveWorkshopEquipmentState,
  type WorkshopIncomingEquipment,
} from "@/features/technician/receiving/lib/workshop-receiving";

type WorkshopReceiptDialogProps = {
  equipment: WorkshopIncomingEquipment;
  onCancel: () => void;
  onRefresh: () => void;
  onFinish: () => void;
};

export function WorkshopReceiptDialog({ equipment, onCancel, onRefresh, onFinish }: WorkshopReceiptDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const submissionLock = useRef(false);
  const [technicianNip, setTechnicianNip] = useState("");
  const [state, formAction, isPending] = useActionState(
    async (previousState: ReceiveWorkshopEquipmentState, formData: FormData): Promise<ReceiveWorkshopEquipmentState> => {
      try {
        return await receiveWorkshopEquipment(previousState, formData);
      } catch {
        return uncertainWorkshopReceiptState();
      } finally {
        submissionLock.current = false;
      }
    },
    initialReceiveWorkshopEquipmentState,
  );

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (!dialog.open) dialog.showModal();
    return () => { if (dialog.open) dialog.close(); };
  }, []);

  useEffect(() => {
    dialogRef.current?.querySelector<HTMLElement>("[data-receipt-focus]:not(:disabled)")?.focus();
  }, [state.status, state.refreshRequired]);

  const confirmation = state.status === "success" ? state.confirmation : null;
  function closeDialog() {
    if (isPending || submissionLock.current) return;
    if (confirmation) onFinish();
    else if (state.refreshRequired) onRefresh();
    else onCancel();
  }
  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    if (submissionLock.current || isPending || state.refreshRequired || confirmation) {
      event.preventDefault();
      return;
    }
    submissionLock.current = true;
  }

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="workshop-receipt-title"
      aria-describedby="workshop-receipt-description"
      aria-busy={isPending}
      onCancel={(event) => { event.preventDefault(); closeDialog(); }}
      className="fixed inset-0 m-auto max-h-[90dvh] w-[calc(100%_-_2rem)] max-w-2xl overflow-y-auto rounded-2xl border-0 bg-white p-0 text-slate-900 shadow-xl backdrop:bg-slate-950/50"
    >
      <header className="flex items-start justify-between gap-4 border-b border-slate-200 p-6">
        <div>
          <h2 id="workshop-receipt-title" className="text-xl font-bold">{confirmation ? "Equipo recibido" : "Recibir equipo en taller"}</h2>
          <p id="workshop-receipt-description" className="mt-2 text-sm text-slate-500">{confirmation ? "La recepción quedó registrada con el técnico responsable." : "Revisa el folio y confirma que tienes este equipo antes de recibirlo."}</p>
        </div>
        <button type="button" disabled={isPending} onClick={closeDialog} aria-label="Cerrar revisión de recepción" className="grid size-9 shrink-0 place-items-center rounded-lg text-slate-500 hover:bg-slate-100 disabled:opacity-60"><X aria-hidden="true" className="size-5" /></button>
      </header>

      {confirmation ? (
        <div className="space-y-5 p-6">
          <div role="status" className="flex items-start gap-3 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-emerald-800"><CheckCircle2 aria-hidden="true" className="mt-0.5 size-5 shrink-0" /><p className="text-sm">{state.message}</p></div>
          <div className="rounded-xl border border-slate-200 p-4">
            <p className="font-mono text-lg font-bold">{confirmation.folio}</p>
            <p className="mt-1 font-medium">{getTransferEquipmentName(confirmation.brand, confirmation.model)}</p>
            <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-2">
              <div><dt className="text-slate-500">Sucursal de origen</dt><dd className="mt-1 font-medium">{confirmation.branchName}</dd></div>
              <div><dt className="text-slate-500">Recibido por</dt><dd className="mt-1 font-medium">{confirmation.technicianName}</dd></div>
              <div><dt className="text-slate-500">Fecha de recepción</dt><dd className="mt-1 font-medium">{formatTransferDate(confirmation.receivedAt)}</dd></div>
              <div><dt className="text-slate-500">Estado del equipo</dt><dd className="mt-1 font-medium text-blue-700">En reparación</dd></div>
            </dl>
          </div>
          <div className="flex flex-wrap justify-end gap-3">
            <button type="button" onClick={onFinish} className="min-h-11 rounded-lg border border-slate-300 px-4 text-sm font-semibold text-slate-700 hover:bg-slate-50">Finalizar</button>
            <Link href={`/tecnico/equipos/${confirmation.folioId}`} data-receipt-focus className="inline-flex min-h-11 items-center justify-center rounded-lg bg-primary px-4 text-sm font-semibold text-white! hover:opacity-90">Abrir equipo</Link>
          </div>
        </div>
      ) : (
        <form action={formAction} onSubmit={handleSubmit} className="space-y-5 p-6">
          <input type="hidden" name="folioId" value={equipment.folioId} />
          <input type="hidden" name="transferId" value={equipment.transferId} />
          <div className="rounded-xl border border-slate-200 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2"><p className="whitespace-nowrap font-mono text-lg font-bold">{equipment.folio}</p><span className="rounded-full bg-violet-50 px-2.5 py-1 text-xs font-semibold text-violet-700">En tránsito</span></div>
            <p className="mt-2 font-semibold">{getTransferEquipmentName(equipment.brand, equipment.model)}</p>
            <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-2">
              <div><dt className="text-slate-500">Cliente</dt><dd className="mt-1 font-medium">{equipment.customerName}</dd><dd className="mt-1 text-slate-500">{equipment.customerPhone}</dd></div>
              <div><dt className="text-slate-500">Sucursal de origen</dt><dd className="mt-1 font-medium">{equipment.branchName}</dd></div>
              <div className="sm:col-span-2"><dt className="text-slate-500">Fecha de envío</dt><dd className="mt-1 font-medium">{formatTransferDate(equipment.sentAt)}</dd></div>
              <div className="sm:col-span-2"><dt className="text-slate-500">Problema reportado</dt><dd className="mt-1 whitespace-pre-wrap break-words">{equipment.problemDescription}</dd></div>
            </dl>
          </div>

          <section aria-label="Reparaciones del equipo">
            <h3 className="text-sm font-semibold">Reparaciones ({equipment.repairs.length})</h3>
            <ul className="mt-2 divide-y divide-slate-200 rounded-xl border border-slate-200">
              {equipment.repairs.map((repair) => (
                <li key={repair.id} className="p-3 text-sm">
                  <div className="flex flex-wrap items-center justify-between gap-2"><p className="font-medium">{repair.repairTypeName}</p><span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${REPAIR_STATES[repair.state].className}`}>{REPAIR_STATES[repair.state].label}</span></div>
                  <p className="mt-1 font-mono text-xs text-slate-500">{repair.subfolio}</p>
                  <p className="mt-2 whitespace-pre-wrap break-words text-slate-600">{repair.problemDescription}</p>
                </li>
              ))}
            </ul>
          </section>

          <div>
            <label htmlFor="workshop-technician-nip" className="text-sm font-semibold">NIP del técnico que recibe</label>
            <input
              id="workshop-technician-nip" name="technicianNip" type="password" inputMode="numeric" autoComplete="off"
              data-receipt-focus required minLength={4} maxLength={4} pattern="[0-9]{4}"
              value={technicianNip} onChange={(event) => setTechnicianNip(event.target.value.replace(/\D/g, "").slice(0, 4))}
              disabled={isPending || state.refreshRequired} aria-invalid={Boolean(state.fieldErrors.technicianNip)}
              aria-describedby={state.fieldErrors.technicianNip ? "workshop-nip-error" : "workshop-nip-help"}
              className="mt-2 h-11 w-full rounded-lg border border-slate-300 px-3 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-blue-100 disabled:bg-slate-50"
            />
            {state.fieldErrors.technicianNip ? <p id="workshop-nip-error" role="alert" className="mt-2 text-xs text-red-600">{state.fieldErrors.technicianNip}</p> : <p id="workshop-nip-help" className="mt-2 text-xs text-slate-500">Tu NIP de 4 dígitos identifica quién recibió el equipo.</p>}
          </div>
          {state.status === "error" && !state.fieldErrors.technicianNip && <p role="alert" className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">{state.message}</p>}
          <div className="flex flex-wrap justify-end gap-3">
            {state.sessionExpired ? (
              <Link href="/tecnico/login" className="inline-flex min-h-11 items-center justify-center rounded-lg bg-primary px-4 text-sm font-semibold text-white!">Iniciar sesión</Link>
            ) : state.refreshRequired ? (
              <button type="button" data-receipt-focus disabled={isPending} onClick={onRefresh} className="min-h-11 rounded-lg bg-primary px-4 text-sm font-semibold text-white! disabled:opacity-60">Actualizar y revisar</button>
            ) : (
              <>
                <button type="button" disabled={isPending} onClick={closeDialog} className="min-h-11 rounded-lg border border-slate-300 px-4 text-sm font-semibold text-slate-700 disabled:opacity-60">Cancelar</button>
                <button type="submit" disabled={isPending} className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-primary px-4 text-sm font-semibold text-white! hover:opacity-90 disabled:opacity-60">{isPending && <LoaderCircle aria-hidden="true" className="size-4 animate-spin" />}{isPending ? "Recibiendo..." : "Confirmar recepción"}</button>
              </>
            )}
          </div>
        </form>
      )}
    </dialog>
  );
}
