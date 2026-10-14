"use client";

import { CheckCircle2, LoaderCircle, Printer, X } from "lucide-react";
import {
  useActionState,
  useEffect,
  useRef,
  useState,
  type FormEvent,
} from "react";

import { confirmWorkshopTransfer } from "@/features/employee/transfers/actions/confirm-workshop-transfer";
import {
  initialConfirmWorkshopTransferState,
  WORKSHOP_TRANSFER_DESTINATION,
  type ConfirmWorkshopTransferState,
} from "@/features/employee/transfers/lib/transfer-confirmation";
import type { EmployeeTransferListItem } from "@/features/employee/transfers/lib/transfer-list";
import { openTransferManifestPdf } from "@/features/employee/transfers/lib/transfer-printing";
import {
  formatTransferDate,
  getTransferEquipmentName,
} from "@/features/employee/transfers/lib/transfer-presentation";

type WorkshopTransferDialogProps = {
  items: readonly EmployeeTransferListItem[];
  onCancel: () => void;
  onRefresh: () => void;
  onFinish: () => void;
};

export function WorkshopTransferDialog({
  items,
  onCancel,
  onRefresh,
  onFinish,
}: WorkshopTransferDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const submissionLock = useRef(false);
  const [employeeNip, setEmployeeNip] = useState("");
  const [isPrinting, setIsPrinting] = useState(false);
  const [printError, setPrintError] = useState<string | null>(null);

  const [state, formAction, isPending] = useActionState(
    async (
      previousState: ConfirmWorkshopTransferState,
      formData: FormData,
    ): Promise<ConfirmWorkshopTransferState> => {
      try {
        return await confirmWorkshopTransfer(previousState, formData);
      } catch {
        return {
          ...initialConfirmWorkshopTransferState,
          status: "error" as const,
          message:
            "No fue posible confirmar el resultado del envío. Actualiza la lista y revisa el estado de los folios antes de intentarlo nuevamente.",
          refreshRequired: true,
        };
      } finally {
        submissionLock.current = false;
      }
    },
    initialConfirmWorkshopTransferState,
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
      ?.querySelector<HTMLElement>("[data-transfer-focus]:not(:disabled)")
      ?.focus();
  }, [state.status, state.refreshRequired]);

  const confirmation = state.status === "success" ? state.confirmation : null;
  const busy = isPending || isPrinting;

  function closeDialog() {
    if (busy || submissionLock.current) return;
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

  async function printManifest() {
    if (!confirmation || busy) return;

    setPrintError(null);
    setIsPrinting(true);

    try {
      await openTransferManifestPdf(confirmation);
    } catch (error) {
      setPrintError(
        error instanceof Error
          ? error.message
          : "No fue posible abrir el manifiesto. Inténtalo nuevamente.",
      );
    } finally {
      setIsPrinting(false);
    }
  }

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="transfer-dialog-title"
      aria-describedby="transfer-dialog-description"
      aria-busy={busy}
      onCancel={(event) => {
        event.preventDefault();
        closeDialog();
      }}
      className="fixed inset-0 m-auto max-h-[90dvh] w-[calc(100%_-_2rem)] max-w-2xl overflow-y-auto rounded-2xl border-0 bg-white p-0 text-slate-900 shadow-xl backdrop:bg-slate-950/50"
    >
      <header className="flex items-start justify-between gap-4 border-b border-slate-200 p-6">
        <div>
          <h2 id="transfer-dialog-title" className="text-xl font-bold">
            {confirmation ? "Envío confirmado" : "Confirmar envío al taller"}
          </h2>
          <p id="transfer-dialog-description" className="mt-2 text-sm text-slate-500">
            {confirmation
              ? "Genera el manifiesto con los equipos y el responsable del envío."
              : "Revisa los equipos seleccionados e identifica al empleado responsable."}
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
            <div><dt className="text-slate-500">Sucursal de origen</dt><dd className="mt-1 font-semibold">{confirmation.branchName}</dd></div>
            <div><dt className="text-slate-500">Destino</dt><dd className="mt-1 font-semibold">{confirmation.destination}</dd></div>
            <div><dt className="text-slate-500">Responsable</dt><dd className="mt-1 font-semibold">{confirmation.employeeName}</dd></div>
            <div><dt className="text-slate-500">Fecha de envío</dt><dd className="mt-1 font-semibold">{formatTransferDate(confirmation.sentAt)}</dd></div>
          </dl>
          <ul className="max-h-60 divide-y divide-slate-200 overflow-y-auto rounded-xl border border-slate-200">
            {confirmation.items.map((item) => (
              <li key={item.transferId} className="px-4 py-3 text-sm">
                <p className="font-mono font-semibold">{item.folio}</p>
                <p className="mt-1 text-slate-600">{getTransferEquipmentName(item.brand, item.model)}</p>
              </li>
            ))}
          </ul>
          {printError && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{printError}</p>}
          <div className="flex flex-wrap justify-end gap-3">
            <button
              type="button"
              data-transfer-focus
              disabled={busy}
              onClick={printManifest}
              className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-primary px-4 text-sm font-semibold text-white! hover:opacity-90 disabled:opacity-60"
            >
              {isPrinting ? <LoaderCircle aria-hidden="true" className="size-4 animate-spin" /> : <Printer aria-hidden="true" className="size-4" />}
              {isPrinting ? "Generando..." : "Generar manifiesto"}
            </button>
            <button type="button" disabled={busy} onClick={onFinish} className="min-h-11 rounded-lg border border-slate-300 px-4 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60">
              Finalizar
            </button>
          </div>
        </div>
      ) : (
        <form action={formAction} onSubmit={handleSubmit} className="space-y-5 p-6">
          <input type="hidden" name="folioIds" value={JSON.stringify(items.map((item) => item.id))} />
          <div className="flex flex-wrap justify-between gap-2 rounded-lg bg-slate-50 px-4 py-3 text-sm">
            <span className="font-semibold">{items.length} {items.length === 1 ? "equipo seleccionado" : "equipos seleccionados"}</span>
            <span className="text-slate-500">Destino: {WORKSHOP_TRANSFER_DESTINATION}</span>
          </div>
          <ul className="max-h-60 divide-y divide-slate-200 overflow-y-auto rounded-xl border border-slate-200">
            {items.map((item) => (
              <li key={item.id} className="px-4 py-3 text-sm">
                <p className="font-mono font-semibold">{item.folio}</p>
                <p className="mt-1 font-medium">{getTransferEquipmentName(item.brand, item.model)}</p>
                <p className="mt-1 text-slate-500">{item.customerName}</p>
              </li>
            ))}
          </ul>
          <div>
            <label htmlFor="transfer-employee-nip" className="text-sm font-semibold">NIP del empleado responsable</label>
            <input
              id="transfer-employee-nip"
              name="employeeNip"
              type="password"
              inputMode="numeric"
              autoComplete="off"
              data-transfer-focus
              required
              minLength={4}
              maxLength={4}
              pattern="[0-9]{4}"
              value={employeeNip}
              onChange={(event) => setEmployeeNip(event.target.value.replace(/\D/g, "").slice(0, 4))}
              disabled={isPending || state.refreshRequired}
              aria-invalid={Boolean(state.fieldErrors.employeeNip)}
              aria-describedby={state.fieldErrors.employeeNip ? "transfer-nip-error" : "transfer-nip-help"}
              className="mt-2 h-11 w-full rounded-lg border border-slate-300 px-3 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-blue-100 disabled:bg-slate-50"
            />
            {state.fieldErrors.employeeNip ? (
              <p id="transfer-nip-error" role="alert" className="mt-2 text-xs text-red-600">{state.fieldErrors.employeeNip}</p>
            ) : (
              <p id="transfer-nip-help" className="mt-2 text-xs text-slate-500">Ingresa tu NIP de 4 dígitos para registrar el envío.</p>
            )}
          </div>
          {state.status === "error" && !state.fieldErrors.employeeNip && (
            <p role="alert" className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">{state.message}</p>
          )}
          <div className="flex flex-wrap justify-end gap-3">
            {state.refreshRequired ? (
              <button type="button" data-transfer-focus onClick={onRefresh} disabled={isPending} className="min-h-11 rounded-lg bg-primary px-4 text-sm font-semibold text-white! disabled:opacity-60">
                Actualizar y revisar
              </button>
            ) : (
              <>
                <button type="button" onClick={closeDialog} disabled={isPending} className="min-h-11 rounded-lg border border-slate-300 px-4 text-sm font-semibold text-slate-700 disabled:opacity-60">
                  Cancelar
                </button>
                <button type="submit" disabled={isPending} className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-primary px-4 text-sm font-semibold text-white! hover:opacity-90 disabled:opacity-60">
                  {isPending && <LoaderCircle aria-hidden="true" className="size-4 animate-spin" />}
                  {isPending ? "Confirmando..." : "Confirmar envío al taller"}
                </button>
              </>
            )}
          </div>
        </form>
      )}
    </dialog>
  );
}
