"use client";

import { CheckCircle2, LoaderCircle, Printer, X } from "lucide-react";
import Link from "next/link";
import {
  useActionState,
  useEffect,
  useRef,
  useState,
  type FormEvent,
} from "react";

import { confirmWorkshopReturn } from "@/features/technician/deliveries/actions/confirm-workshop-return";
import {
  initialConfirmWorkshopReturnState,
  groupWorkshopReturnItems,
  uncertainWorkshopReturnState,
  type ConfirmWorkshopReturnState,
  type WorkshopDeliveryItem,
} from "@/features/technician/deliveries/lib/workshop-deliveries";
import { openWorkshopReturnManifestPdf } from "@/features/technician/deliveries/lib/workshop-return-printing";
import {
  formatTransferDate,
  getTransferEquipmentName,
} from "@/features/employee/transfers/lib/transfer-presentation";

type WorkshopReturnDialogProps = {
  items: readonly WorkshopDeliveryItem[];
  onCancelAction: () => void;
  onRefreshAction: () => void;
  onFinishAction: () => void;
};

export function WorkshopReturnDialog({
  items,
  onCancelAction,
  onRefreshAction,
  onFinishAction,
}: WorkshopReturnDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const submissionLock = useRef(false);
  const printingLock = useRef(false);
  const [technicianNip, setTechnicianNip] = useState("");
  const [isPrinting, setIsPrinting] = useState(false);
  const [printError, setPrintError] = useState<string | null>(null);

  const [state, formAction, isPending] = useActionState(
    async (
      previousState: ConfirmWorkshopReturnState,
      formData: FormData,
    ): Promise<ConfirmWorkshopReturnState> => {
      try {
        return await confirmWorkshopReturn(previousState, formData);
      } catch {
        return uncertainWorkshopReturnState();
      } finally {
        submissionLock.current = false;
      }
    },
    initialConfirmWorkshopReturnState,
  );

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (!dialog.open) dialog.showModal();

    return () => {
      if (dialog.open) dialog.close();
    };
  }, []);

  useEffect(() => {
    dialogRef.current
      ?.querySelector<HTMLElement>("[data-return-focus]:not(:disabled)")
      ?.focus();
  }, [state.status, state.refreshRequired]);

  const confirmation = state.status === "success" ? state.confirmation : null;
  const busy = isPending || isPrinting;
  const confirmedGroups = groupWorkshopReturnItems(confirmation?.items ?? []);

  function closeDialog() {
    if (busy || submissionLock.current || printingLock.current) return;
    if (confirmation) onFinishAction();
    else if (state.refreshRequired) onRefreshAction();
    else onCancelAction();
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    if (submissionLock.current || isPending || state.refreshRequired || confirmation) {
      event.preventDefault();
      return;
    }

    submissionLock.current = true;
  }

  async function printManifest(branchId: string) {
    if (!confirmation || busy || printingLock.current) return;
    printingLock.current = true;

    setPrintError(null);
    setIsPrinting(true);

    try {
      await openWorkshopReturnManifestPdf(confirmation, branchId);
    } catch (error) {
      setPrintError(
        error instanceof Error
          ? error.message
          : "No fue posible abrir el manifiesto. Inténtalo nuevamente.",
      );
    } finally {
      printingLock.current = false;
      setIsPrinting(false);
    }
  }

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="return-dialog-title"
      aria-describedby="return-dialog-description"
      aria-busy={busy}
      onCancel={(event) => {
        event.preventDefault();
        closeDialog();
      }}
      className="fixed inset-0 m-auto max-h-[90dvh] w-[calc(100%_-_2rem)] max-w-2xl overflow-y-auto rounded-2xl border-0 bg-white p-0 text-slate-900 shadow-xl backdrop:bg-slate-950/50"
    >
      <header className="flex items-start justify-between gap-4 border-b border-slate-200 p-6">
        <div>
          <h2 id="return-dialog-title" className="text-xl font-bold">
            {confirmation ? "Salida confirmada" : "Confirmar salida a sucursal"}
          </h2>
          <p id="return-dialog-description" className="mt-2 text-sm text-slate-500">
            {confirmation
              ? "Genera el manifiesto de cada sucursal con los equipos y el responsable de la salida."
              : "Confirma que entregaste físicamente estos equipos al responsable del traslado e ingresa tu NIP."}
          </p>
        </div>
        <button
          type="button"
          onClick={closeDialog}
          disabled={busy}
          aria-label="Cerrar revisión del envío"
          className="grid size-9 shrink-0 place-items-center rounded-lg text-slate-500 hover:bg-slate-100 disabled:opacity-40"
        >
          <X aria-hidden="true" className="size-5" />
        </button>
      </header>

      {confirmation ? (
        <div className="space-y-5 p-6">
          <div role="status" className="flex gap-3 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-800">
            <CheckCircle2 aria-hidden="true" className="size-5 shrink-0" />
            <p>{state.message}</p>
          </div>
          <dl className="grid gap-4 text-sm sm:grid-cols-2">
            <div><dt className="text-slate-500">Origen</dt><dd className="mt-1 font-semibold">{confirmation.origin}</dd></div>
            <div><dt className="text-slate-500">Destino</dt><dd className="mt-1 font-semibold">{confirmedGroups.map((group) => group.branchName).join(", ")}</dd></div>
            <div><dt className="text-slate-500">Responsable</dt><dd className="mt-1 font-semibold">{confirmation.technicianName}</dd></div>
            <div><dt className="text-slate-500">Fecha de envío</dt><dd className="mt-1 font-semibold">{formatTransferDate(confirmation.sentAt)}</dd></div>
          </dl>
          <ul className="max-h-60 divide-y divide-slate-200 overflow-y-auto rounded-xl border border-slate-200">
            {confirmation.items.map((item) => (
              <li key={item.transferId} className="px-4 py-3 text-sm">
                <p className="font-mono font-semibold">{item.folio}</p>
                <p className="mt-1 text-slate-600">{getTransferEquipmentName(item.brand, item.model)}</p>
                <p className="mt-1 text-xs text-slate-500">Destino: {item.branchName}</p>
              </li>
            ))}
          </ul>
          {printError && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{printError}</p>}
          <div className="flex flex-wrap justify-end gap-3">
            {confirmedGroups.map((group, index) => (
              <button
                key={group.branchId}
                type="button"
                data-return-focus={index === 0 ? true : undefined}
                disabled={busy}
                onClick={() => { void printManifest(group.branchId); }}
                className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-primary px-4 text-sm font-semibold text-white! hover:opacity-90 disabled:opacity-60"
              >
                {isPrinting ? <LoaderCircle aria-hidden="true" className="size-4 animate-spin" /> : <Printer aria-hidden="true" className="size-4" />}
                {isPrinting ? "Generando..." : confirmedGroups.length === 1 ? "Generar manifiesto" : `Manifiesto — ${group.branchName} (${group.items.length})`}
              </button>
            ))}
            <button type="button" disabled={busy} onClick={closeDialog} className="min-h-11 rounded-lg border border-slate-300 px-4 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60">
              Finalizar
            </button>
          </div>
        </div>
      ) : (
        <form action={formAction} onSubmit={handleSubmit} className="space-y-5 p-6">
          <input type="hidden" name="folioIds" value={JSON.stringify(items.map((item) => item.id))} />
          <div className="flex flex-wrap justify-between gap-2 rounded-lg bg-slate-50 px-4 py-3 text-sm">
            <span className="font-semibold">{items.length} {items.length === 1 ? "equipo seleccionado" : "equipos seleccionados"}</span>
            <span className="text-slate-500">Destino: sucursal de origen de cada equipo</span>
          </div>
          <ul className="max-h-60 divide-y divide-slate-200 overflow-y-auto rounded-xl border border-slate-200">
            {items.map((item) => (
              <li key={item.id} className="px-4 py-3 text-sm">
                <p className="font-mono font-semibold">{item.folio}</p>
                <p className="mt-1 font-medium">{getTransferEquipmentName(item.brand, item.model)}</p>
                <p className="mt-1 text-slate-500">{item.customerName}</p>
                <p className="mt-1 text-xs font-medium text-primary">Destino: {item.branchName}</p>
              </li>
            ))}
          </ul>
          <div>
            <label htmlFor="return-technician-nip" className="text-sm font-semibold">NIP del técnico que entrega los equipos</label>
            <input
              id="return-technician-nip"
              name="technicianNip"
              type="password"
              inputMode="numeric"
              autoComplete="off"
              data-return-focus
              required
              minLength={4}
              maxLength={4}
              pattern="[0-9]{4}"
              value={technicianNip}
              onChange={(event) => setTechnicianNip(event.target.value.replace(/\D/g, "").slice(0, 4))}
              disabled={isPending || state.refreshRequired}
              aria-invalid={Boolean(state.fieldErrors.technicianNip)}
              aria-describedby={state.fieldErrors.technicianNip ? "return-nip-error" : "return-nip-help"}
              className="mt-2 h-11 w-full rounded-lg border border-slate-300 px-3 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-blue-100 disabled:bg-slate-50"
            />
            {state.fieldErrors.technicianNip ? (
              <p id="return-nip-error" role="alert" className="mt-2 text-xs text-red-600">{state.fieldErrors.technicianNip}</p>
            ) : (
              <p id="return-nip-help" className="mt-2 text-xs text-slate-500">Ingresa tu NIP de 4 dígitos para registrar el envío.</p>
            )}
          </div>
          {state.status === "error" && !state.fieldErrors.technicianNip && (
            <p role="alert" className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">{state.message}</p>
          )}
          <div className="flex flex-wrap justify-end gap-3">
            {state.sessionExpired ? (
              <Link href="/tecnico/login" className="inline-flex min-h-11 items-center rounded-lg bg-primary px-4 text-sm font-semibold text-white!">Iniciar sesión</Link>
            ) : state.refreshRequired ? (
              <button type="button" data-return-focus onClick={onRefreshAction} disabled={isPending} className="min-h-11 rounded-lg bg-primary px-4 text-sm font-semibold text-white! disabled:opacity-60">
                Actualizar y revisar
              </button>
            ) : (
              <>
                <button type="button" onClick={closeDialog} disabled={isPending} className="min-h-11 rounded-lg border border-slate-300 px-4 text-sm font-semibold text-slate-700 disabled:opacity-60">
                  Cancelar
                </button>
                <button type="submit" disabled={isPending} className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-primary px-4 text-sm font-semibold text-white! hover:opacity-90 disabled:opacity-60">
                  {isPending && <LoaderCircle aria-hidden="true" className="size-4 animate-spin" />}
                  {isPending ? "Confirmando..." : "Confirmar salida a sucursal"}
                </button>
              </>
            )}
          </div>
        </form>
      )}
    </dialog>
  );
}
