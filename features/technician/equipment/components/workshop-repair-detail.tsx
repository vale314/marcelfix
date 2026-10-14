"use client";

import { Camera, Pencil, RefreshCw, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

import { EmployeeRepairDetailView } from "@/features/employee/repairs/components/employee-repair-detail";
import { WorkshopRepairActionDialog, type WorkshopRepairDialogSelection } from "@/features/technician/equipment/components/workshop-repair-action-dialog";
import { WORKSHOP_REPAIR_STATUS_MESSAGES, type WorkshopRepairDetail, type WorkshopRepairOperation } from "@/features/technician/equipment/lib/workshop-repair-detail";

export function WorkshopRepairDetailView({ data }: { data: WorkshopRepairDetail }) {
  const router = useRouter();
  const [isRefreshing, startRefresh] = useTransition();
  const [dialog, setDialog] = useState<WorkshopRepairDialogSelection | null>(() => data.repair.state === "autorizada" ? { operation: "iniciar", snapshot: data } : null);
  const busy = isRefreshing || dialog !== null;
  const working = data.repair.state === "en_reparacion";

  function review(operation: WorkshopRepairOperation, photoId?: string) {
    if (!busy) setDialog({ operation, snapshot: data, photoId });
  }
  function closeAndRefresh() {
    setDialog(null);
    startRefresh(() => router.refresh());
  }
  const photoActions = Object.fromEntries(data.photos
    .filter((photo) => working && data.deletablePhotoIds.includes(photo.id))
    .map((photo) => [photo.id, <button key={photo.id} type="button" disabled={busy} onClick={() => review("eliminar_foto", photo.id)} aria-label={`Eliminar evidencia ${photo.order}`} className="mt-2 inline-flex min-h-9 items-center gap-1 rounded-lg px-2 text-xs font-semibold text-red-600 hover:bg-red-50 disabled:opacity-60"><Trash2 aria-hidden="true" className="size-3.5" /> Eliminar</button>]));
  const actionButton = "min-h-11 w-full rounded-lg px-4 text-sm font-semibold text-white! disabled:opacity-60";

  const actions = (
    <div className="space-y-4">
      {(working || data.repair.state === "autorizada" || data.repair.state === "pendiente_cotizacion") && <section className="space-y-3 rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <h2 className="text-base font-semibold text-slate-950">Acciones del técnico</h2>
        {data.repair.state === "autorizada" && <button type="button" disabled={busy} onClick={() => review("iniciar")} className={`${actionButton} bg-primary`}>Aceptar y continuar</button>}
        {data.repair.state === "pendiente_cotizacion" && <button type="button" disabled={busy} onClick={() => review("cotizar")} className={`${actionButton} bg-primary`}>Cotizar reparación</button>}
        {working && <>
          <button type="button" disabled={busy} onClick={() => review("finalizar")} className={`${actionButton} bg-emerald-600`}>Finalizar reparación</button>
          {data.quotation && !data.quotation.extra ? <button type="button" disabled={busy} onClick={() => review("recotizar")} className={`${actionButton} bg-primary`}>Recotizar</button> : data.quotation?.extra && <p className="rounded-lg bg-slate-50 p-3 text-xs text-slate-500">Este subfolio ya utilizó su única recotización.</p>}
          <button type="button" disabled={busy} onClick={() => review("rechazar")} className={`${actionButton} bg-red-600`}>Rechazar por técnico</button>
        </>}
      </section>}
      {data.technician && (data.repair.state === "finalizada" || data.repair.state === "rechazada_por_tecnico") && <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm"><h2 className="text-base font-semibold text-slate-950">Cierre del subfolio</h2><p className="mt-3 text-sm font-medium text-slate-900">{data.technician.name}</p><p className="mt-2 whitespace-pre-wrap break-words text-sm leading-6 text-slate-600">{data.technician.detail}</p></section>}
      <button type="button" disabled={busy} onClick={() => startRefresh(() => router.refresh())} className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-600 disabled:opacity-60"><RefreshCw aria-hidden="true" className={`size-4 ${isRefreshing ? "animate-spin" : ""}`} /> Actualizar reparación</button>
    </div>
  );

  return (
    <>
      <EmployeeRepairDetailView
        data={data}
        audience="workshop"
        statusMessage={WORKSHOP_REPAIR_STATUS_MESSAGES[data.repair.state]}
        relatedTechnician={data.technician}
        diagnosisActions={working && <button type="button" disabled={busy} onClick={() => review("diagnostico")} className="inline-flex min-h-9 items-center gap-1 rounded-lg border border-blue-200 px-3 text-xs font-semibold text-primary hover:bg-blue-50 disabled:opacity-60"><Pencil aria-hidden="true" className="size-3.5" /> Editar</button>}
        evidenceActions={working && data.photos.length < 4 && <button type="button" disabled={busy} onClick={() => review("agregar_foto")} className="inline-flex min-h-9 items-center gap-1 rounded-lg border border-blue-200 px-3 text-xs font-semibold text-primary hover:bg-blue-50 disabled:opacity-60"><Camera aria-hidden="true" className="size-3.5" /> Agregar</button>}
        photoActions={photoActions}
        workshopActions={actions}
      />
      {dialog && <WorkshopRepairActionDialog key={`${dialog.operation}:${dialog.snapshot.repair.updatedAt}:${dialog.photoId ?? ""}`} selection={dialog} onCancelAction={() => setDialog(null)} onRefreshAction={closeAndRefresh} onFinishAction={closeAndRefresh} />}
    </>
  );
}
