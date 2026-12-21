"use client";

import { CheckCircle2, LoaderCircle, X } from "lucide-react";
import Link from "next/link";
import { useActionState, useEffect, useRef, useState, type FormEvent } from "react";

import { folioMoney } from "@/features/employee/repairs/lib/folio-quotation-presentation";
import { updateWorkshopRepair } from "@/features/technician/equipment/actions/update-workshop-repair";
import { prepareWorkshopRepairPhoto } from "@/features/technician/equipment/lib/prepare-workshop-repair-photo";
import {
  initialWorkshopRepairActionState,
  parseWorkshopCurrencyCents,
  requiresWorkshopTechnicianNip,
  uncertainWorkshopRepairState,
  type WorkshopRepairActionState,
  type WorkshopRepairDetail,
  type WorkshopRepairOperation,
} from "@/features/technician/equipment/lib/workshop-repair-detail";

export type WorkshopRepairDialogSelection = {
  operation: WorkshopRepairOperation;
  snapshot: WorkshopRepairDetail;
  photoId?: string;
};

const titles: Record<WorkshopRepairOperation, string> = {
  iniciar: "El cliente autorizó la reparación", diagnostico: "Actualizar diagnóstico", cotizar: "Cotizar reparación",
  recotizar: "Recotizar reparación", finalizar: "Finalizar reparación", rechazar: "Rechazar por técnico",
  agregar_foto: "Agregar evidencia", eliminar_foto: "Eliminar evidencia",
};

const submitLabels: Record<WorkshopRepairOperation, string> = {
  iniciar: "Aceptar y continuar", diagnostico: "Guardar diagnóstico", cotizar: "Registrar cotización", recotizar: "Registrar recotización",
  finalizar: "Confirmar finalización", rechazar: "Confirmar rechazo", agregar_foto: "Guardar evidencia", eliminar_foto: "Confirmar eliminación",
};

export function WorkshopRepairActionDialog({ selection, onCancelAction, onRefreshAction, onFinishAction }: {
  selection: WorkshopRepairDialogSelection;
  onCancelAction: () => void;
  onRefreshAction: () => void;
  onFinishAction: () => void;
}) {
  const { operation, snapshot } = selection;
  const dialogRef = useRef<HTMLDialogElement>(null);
  const submissionLock = useRef(false);
  const preparationVersion = useRef(0);
  const [nip, setNip] = useState("");
  const [diagnosis, setDiagnosis] = useState(snapshot.repair.diagnosis ?? "");
  const [parts, setParts] = useState("0.00");
  const [labor, setLabor] = useState("0.00");
  const [reason, setReason] = useState("");
  const [photo, setPhoto] = useState<File | null>(null);
  const [photoPreview, setPhotoPreview] = useState<string | null>(null);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const [isPreparing, setIsPreparing] = useState(false);
  const [state, formAction, isPending] = useActionState(
    async (previous: WorkshopRepairActionState, formData: FormData): Promise<WorkshopRepairActionState> => {
      try {
        if (operation === "agregar_foto" && photo) formData.set("photo", photo);
        const result = await updateWorkshopRepair(previous, formData);
        if (result.status === "success" && operation === "iniciar") onFinishAction();
        return result;
      } catch { return uncertainWorkshopRepairState(); }
      finally { submissionLock.current = false; }
    }, initialWorkshopRepairActionState,
  );
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (!dialog.open) dialog.showModal();
    dialog.querySelector<HTMLElement>("[data-repair-focus]")?.focus();
    const pendingPreparation = preparationVersion;
    return () => {
      pendingPreparation.current++;
      if (dialog.open) dialog.close();
    };
  }, []);
  useEffect(() => () => { if (photoPreview) URL.revokeObjectURL(photoPreview); }, [photoPreview]);

  const confirmation = state.status === "success" ? state.confirmation : null;
  const busy = isPending || isPreparing;
  const requiresNip = requiresWorkshopTechnicianNip(operation);
  function close() {
    if (busy || submissionLock.current) return;
    if (confirmation) onFinishAction();
    else if (state.refreshRequired) onRefreshAction();
    else onCancelAction();
  }
  function submit(event: FormEvent<HTMLFormElement>) {
    if (submissionLock.current || busy || confirmation || state.refreshRequired || (operation === "agregar_foto" && !photo)) {
      event.preventDefault(); return;
    }
    submissionLock.current = true;
  }
  async function choosePhoto(file: File | undefined) {
    const version = ++preparationVersion.current;
    setPhoto(null); setPhotoPreview(null); setPhotoError(null);
    if (!file) { setIsPreparing(false); return; }
    setIsPreparing(true);
    try {
      const prepared = await prepareWorkshopRepairPhoto(file);
      if (version !== preparationVersion.current) return;
      setPhoto(prepared); setPhotoPreview(URL.createObjectURL(prepared));
    } catch (error) {
      if (version === preparationVersion.current) setPhotoError(error instanceof Error ? error.message : "No fue posible preparar la evidencia.");
    } finally { if (version === preparationVersion.current) setIsPreparing(false); }
  }
  const inputClass = "mt-2 min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-blue-100 disabled:bg-slate-50";
  const blocked = busy || state.refreshRequired;
  const total = (parseWorkshopCurrencyCents(parts) ?? 0) + (parseWorkshopCurrencyCents(labor) ?? 0);

  return (
    <dialog ref={dialogRef} aria-labelledby="repair-operation-title" aria-busy={busy}
      onCancel={(event) => { event.preventDefault(); close(); }}
      className="fixed inset-0 m-auto max-h-[90dvh] w-[calc(100%_-_2rem)] max-w-xl overflow-y-auto rounded-2xl border-0 bg-white p-0 text-slate-900 shadow-xl backdrop:bg-slate-950/50">
      <header className="flex items-start justify-between gap-4 border-b border-slate-200 p-6">
        <div><h2 id="repair-operation-title" className="text-lg font-bold">{confirmation ? "Operación confirmada" : titles[operation]}</h2><p className="mt-2 font-mono text-xs text-slate-500">{snapshot.folio} · {snapshot.repair.subfolio}</p></div>
        <button type="button" disabled={busy} onClick={close} aria-label="Cerrar operación" className="grid size-9 shrink-0 place-items-center rounded-lg text-slate-500 hover:bg-slate-100 disabled:opacity-60"><X aria-hidden="true" className="size-5" /></button>
      </header>
      {confirmation ? (
        <div className="space-y-5 p-6">
          <div role="status" className="flex gap-3 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-800"><CheckCircle2 aria-hidden="true" className="size-5 shrink-0" /><p>{state.message}</p></div>
          {confirmation.technicianName && <p className="text-sm text-slate-600">Técnico responsable: <span className="font-semibold text-slate-900">{confirmation.technicianName}</span></p>}
          <button type="button" onClick={onFinishAction} className="min-h-11 w-full rounded-lg bg-primary px-4 text-sm font-semibold text-white!">Continuar</button>
        </div>
      ) : (
        <form action={formAction} onSubmit={submit} className="space-y-5 p-6">
          <input type="hidden" name="folioId" value={snapshot.folioId} />
          <input type="hidden" name="repairId" value={snapshot.repair.id} />
          <input type="hidden" name="revision" value={snapshot.repair.updatedAt} />
          <input type="hidden" name="operation" value={operation} />
          {selection.photoId && <input type="hidden" name="photoId" value={selection.photoId} />}
          <div className="rounded-lg bg-slate-50 p-4 text-sm"><p className="font-semibold">{snapshot.equipmentName}</p><p className="mt-1 text-slate-600">{snapshot.repair.repairTypeName}</p></div>
          {operation === "iniciar" && <p className="text-sm leading-6 text-slate-600">La cotización fue autorizada. Acepta para comenzar o retomar esta reparación.</p>}
          {operation === "finalizar" && <p className="text-sm leading-6 text-slate-600">Confirma que terminaste correctamente el trabajo de este subfolio. El equipo finalizará cuando todas sus reparaciones estén cerradas.</p>}
          {operation === "eliminar_foto" && <p className="text-sm leading-6 text-slate-600">Se eliminará esta evidencia del subfolio. Confirma que seleccionaste la fotografía correcta.</p>}
          {operation === "diagnostico" && <div><label htmlFor="repair-diagnosis" className="text-sm font-semibold">Diagnóstico técnico</label><textarea id="repair-diagnosis" name="diagnosis" data-repair-focus rows={7} maxLength={10_000} value={diagnosis} onChange={(event) => setDiagnosis(event.target.value)} disabled={blocked} className={`${inputClass} py-3`} /><p className="mt-2 text-xs text-slate-500">Registra los resultados de la revisión y las observaciones del trabajo.</p></div>}
          {(operation === "cotizar" || operation === "recotizar") && (
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="repair-parts" className="text-sm font-semibold">
                  {operation === "recotizar" ? "Refacciones adicionales" : "Refacciones"}{" "}
                  (MXN)
                </label>
                <input
                  id="repair-parts"
                  name="parts"
                  data-repair-focus
                  inputMode="decimal"
                  required
                  maxLength={13}
                  pattern="[0-9]{1,10}([.][0-9]{1,2})?"
                  value={parts}
                  onChange={(event) => setParts(event.target.value)}
                  disabled={blocked}
                  className={inputClass}
                />
              </div>
              <div>
                <label htmlFor="repair-labor" className="text-sm font-semibold">
                  {operation === "recotizar" ? "Honorarios adicionales" : "Honorarios"} (MXN)
                </label>
                <input
                  id="repair-labor"
                  name="labor"
                  inputMode="decimal"
                  required
                  maxLength={13}
                  pattern="[0-9]{1,10}([.][0-9]{1,2})?"
                  value={labor}
                  onChange={(event) => setLabor(event.target.value)}
                  disabled={blocked}
                  className={inputClass}
                />
              </div>
              <p className="rounded-lg bg-blue-50 p-3 text-sm font-semibold text-blue-700 sm:col-span-2">
                {operation === "recotizar" ? "Total adicional" : "Total"} ·{" "}
                {folioMoney(total)}
              </p>
            </div>
          )}
          {operation === "recotizar" && (
            <div className="space-y-2 text-sm">
              <p>
                Captura únicamente lo que se suma a tus costos anteriores. Usa 0 en el
                concepto que no cambie.
              </p>
              <label className="flex items-start gap-2">
                <input
                  type="checkbox"
                  name="sameScope"
                  disabled={blocked}
                  className="mt-1"
                />
                Confirmo que se mantiene el mismo trabajo y solo cambiaron los costos.
              </label>
              <p className="text-xs text-slate-500">
                Si cambió el trabajo o tienes dudas, deja la casilla sin marcar para
                solicitar autorización.
              </p>
            </div>
          )}
          {(operation === "recotizar" || operation === "rechazar") && <div><label htmlFor="repair-reason" className="text-sm font-semibold">{operation === "recotizar" ? "Motivo de la recotización" : "Motivo del rechazo"}</label><textarea id="repair-reason" name="reason" rows={4} required maxLength={5_000} value={reason} onChange={(event) => setReason(event.target.value)} disabled={blocked} className={`${inputClass} py-3`} /></div>}
          {operation === "agregar_foto" && <div>
            <label htmlFor="repair-photo" className="text-sm font-semibold">Fotografía de evidencia</label>
            <input id="repair-photo" type="file" accept="image/jpeg,image/png,image/webp" required data-repair-focus disabled={blocked} onChange={(event) => { void choosePhoto(event.target.files?.[0]); }} className="mt-2 block w-full text-sm text-slate-600 file:mr-3 file:rounded-lg file:border-0 file:bg-blue-50 file:px-4 file:py-3 file:font-semibold file:text-primary" />
            {isPreparing && <p role="status" className="mt-3 text-sm text-slate-500">Preparando fotografía...</p>}
            {photoPreview && (
              <div className="mt-4 overflow-hidden rounded-xl border border-slate-200">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={photoPreview} alt="Vista previa de la evidencia seleccionada" className="max-h-72 w-full object-contain" />
              </div>
            )}
            {photoError && <p role="alert" className="mt-3 text-sm text-red-700">{photoError}</p>}
          </div>}
          {requiresNip && <div><label htmlFor="repair-technician-nip" className="text-sm font-semibold">NIP del técnico responsable</label><input id="repair-technician-nip" name="technicianNip" type="password" inputMode="numeric" autoComplete="off" required minLength={4} maxLength={4} pattern="[0-9]{4}" data-repair-focus={operation === "finalizar" || operation === "rechazar" ? true : undefined} value={nip} onChange={(event) => setNip(event.target.value.replace(/\D/g, "").slice(0, 4))} disabled={blocked} className={inputClass} /></div>}
          {state.status === "error" && <p role="alert" className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">{state.message}</p>}
          <div className="flex flex-wrap justify-end gap-3">
            {state.sessionExpired ? <Link href="/tecnico/login" className="inline-flex min-h-11 items-center rounded-lg bg-primary px-4 text-sm font-semibold text-white!">Iniciar sesión</Link>
              : state.refreshRequired ? <button type="button" disabled={busy} onClick={onRefreshAction} className="min-h-11 rounded-lg bg-primary px-4 text-sm font-semibold text-white! disabled:opacity-60">Actualizar y revisar</button>
                : <><button type="button" disabled={busy} onClick={close} className="min-h-11 rounded-lg border border-slate-300 px-4 text-sm font-semibold text-slate-700 disabled:opacity-60">Cancelar</button><button type="submit" data-repair-focus={operation === "iniciar" ? true : undefined} disabled={busy || (operation === "agregar_foto" && !photo)} className={`inline-flex min-h-11 items-center justify-center gap-2 rounded-lg px-4 text-sm font-semibold text-white! disabled:opacity-60 ${operation === "rechazar" || operation === "eliminar_foto" ? "bg-red-600" : "bg-primary"}`}>{busy && <LoaderCircle aria-hidden="true" className="size-4 animate-spin" />}{busy ? "Guardando..." : submitLabels[operation]}</button></>}
          </div>
        </form>
      )}
    </dialog>
  );
}
