"use client";

import { useActionState, useId, useState } from "react";

import {
  registerRepairClientDecision,
  type RegisterRepairClientDecisionState,
} from "@/features/employee/repairs/actions/register-repair-client-decision";
import { folioMoney } from "@/features/employee/repairs/lib/folio-quotation-presentation";
import {
  getRepairPendingDecision,
  type EmployeeRepairDetail,
  type RepairClientDecision,
  type RepairDecisionTarget,
  type RepairDetailQuotation,
} from "@/features/employee/repairs/lib/repair-detail";

const initialState: RegisterRepairClientDecisionState = {
  status: "idle",
  message: null,
  fieldErrors: {},
  refreshRequired: false,
};

type ConfirmationProps = {
  data: EmployeeRepairDetail;
  quotation: RepairDetailQuotation;
  target: RepairDecisionTarget;
  decision: RepairClientDecision;
  onCancel: () => void;
};

function DecisionConfirmation({
  data,
  quotation,
  target,
  decision,
  onCancel,
}: ConfirmationProps) {
  const [state, formAction, pending] = useActionState(
    registerRepairClientDecision,
    initialState,
  );

  const id = useId();
  const approving = decision === "autorizada";
  const baseCents = quotation.priceCents;
  const extra = quotation.extra;

  const blocked =
    pending || state.status === "success" || state.refreshRequired;

  const revision = data.revisionToken ?? "";

  return (
    <form
      action={formAction}
      aria-labelledby={`${id}-title`}
      aria-busy={pending}
      className="rounded-lg border border-slate-200 bg-slate-50 p-4"
    >
      <input type="hidden" name="folioId" value={data.folioId} />
      <input type="hidden" name="repairId" value={data.repair.id} />
      <input type="hidden" name="quotationId" value={quotation.id} />
      <input type="hidden" name="target" value={target} />
      <input type="hidden" name="decision" value={decision} />
      <input type="hidden" name="revision" value={revision} />

      <h3 id={`${id}-title`} className="text-sm font-semibold text-slate-900">
        {approving ? "Confirmar autorización" : "Confirmar rechazo"}
      </h3>

      <p className="mt-2 font-mono text-xs text-slate-500">{data.repair.subfolio}</p>

      <dl className="mt-3 space-y-2 text-xs">
        <div className="flex justify-between gap-3">
          <dt className="text-slate-500">Cotización inicial</dt>
          <dd className="font-semibold text-slate-900">{folioMoney(baseCents)}</dd>
        </div>

        {target === "requote" && extra && (
          <>
            <div className="flex justify-between gap-3">
              <dt className="text-slate-500">Adicional solicitado</dt>
              <dd className="font-semibold text-slate-900">
                {folioMoney(extra.amountCents)}
              </dd>
            </div>

            <div className="flex justify-between gap-3">
              <dt className="text-slate-500">Total si se autoriza</dt>
              <dd className="font-semibold text-slate-900">
                {folioMoney(baseCents + extra.amountCents)}
              </dd>
            </div>
          </>
        )}
        {approving && data.balanceIfAcceptedCents != null && (
          <div className="flex justify-between gap-3 border-t border-slate-200 pt-2">
            <dt className="text-slate-600">
              {data.balanceIfAcceptedCents < 0
                ? "Saldo a favor si se autoriza"
                : "Saldo del equipo si se autoriza"}
            </dt>
            <dd className="font-semibold text-slate-900">
              {folioMoney(Math.abs(data.balanceIfAcceptedCents))}
            </dd>
          </div>
        )}
      </dl>

      {target === "requote" && extra && (
        <p className="mt-3 whitespace-pre-wrap break-words text-xs leading-5 text-slate-600">
          {extra.reason}
        </p>
      )}

      <p
        className={[
          "mt-3 rounded-lg p-3 text-xs leading-5",
          approving ? "bg-blue-50 text-blue-800" : "bg-red-50 text-red-800",
        ].join(" ")}
      >
        {approving
          ? target === "requote"
            ? "Registrarás que el cliente autorizó el adicional. La reparación volverá a estar en proceso en el taller."
            : "Registrarás que el cliente autorizó la cotización inicial."
          : target === "requote"
            ? "Rechazar el adicional rechaza toda esta reparación, incluida la cotización inicial. El subfolio completo quedará excluido del total del equipo."
            : "La reparación quedará Rechazada por cliente y excluida del total del equipo."}
      </p>

      <div className="mt-4">
        <label htmlFor={`${id}-nip`} className="text-xs font-semibold text-slate-700">
          NIP del empleado
        </label>

        <input
          id={`${id}-nip`}
          name="employeeNip"
          type="password"
          inputMode="numeric"
          autoComplete="off"
          pattern="[0-9]{4}"
          minLength={4}
          maxLength={4}
          required
          disabled={blocked}
          aria-invalid={Boolean(state.fieldErrors.employeeNip)}
          aria-describedby={
            state.fieldErrors.employeeNip ? `${id}-nip-error` : `${id}-nip-help`
          }
          className="mt-2 h-11 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm tracking-widest text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary disabled:opacity-60"
        />

        {state.fieldErrors.employeeNip ? (
          <p id={`${id}-nip-error`} className="mt-2 text-xs text-red-700">
            {state.fieldErrors.employeeNip}
          </p>
        ) : (
          <p id={`${id}-nip-help`} className="mt-2 text-xs leading-5 text-slate-500">
            Ingresa tus 4 dígitos para identificar quién registra la respuesta del
            cliente.
          </p>
        )}
      </div>

      {state.message && (
        <p
          role={state.status === "error" ? "alert" : "status"}
          className={[
            "mt-4 rounded-lg p-3 text-xs leading-5",
            state.status === "success"
              ? "bg-emerald-50 text-emerald-800"
              : "bg-red-50 text-red-800",
          ].join(" ")}
        >
          {state.message}
        </p>
      )}

      {state.status === "success" || state.refreshRequired ? (
        <button
          type="button"
          onClick={() => window.location.reload()}
          className="mt-4 min-h-11 w-full rounded-lg bg-primary px-3 py-2 text-sm font-semibold text-white hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
        >
          Actualizar estado
        </button>
      ) : (
        <div className="mt-4 flex flex-wrap gap-2">
          <button
            type="submit"
            disabled={pending}
            className={[
              "min-h-11 flex-1 rounded-lg px-3 py-2 text-xs font-semibold text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 disabled:cursor-wait disabled:opacity-60",
              approving
                ? "bg-emerald-700 hover:bg-emerald-800 focus-visible:ring-emerald-600"
                : "bg-red-700 hover:bg-red-800 focus-visible:ring-red-600",
            ].join(" ")}
          >
            {pending
              ? "Guardando…"
              : approving
                ? "Confirmar autorización"
                : "Confirmar rechazo"}
          </button>

          <button
            type="button"
            disabled={pending}
            onClick={onCancel}
            className="min-h-11 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary disabled:opacity-60"
          >
            Cancelar
          </button>
        </div>
      )}
    </form>
  );
}

export function RepairClientDecisionActions({
  data,
}: {
  data: EmployeeRepairDetail;
}) {
  const [decision, setDecision] = useState<RepairClientDecision | null>(null);
  const target = getRepairPendingDecision(data);
  const quotation = data.quotation;

  if (!target || !quotation) {
    return null;
  }

  if (decision) {
    return (
      <DecisionConfirmation
        key={JSON.stringify([data.repair.id, quotation, target, decision])}
        data={data}
        quotation={quotation}
        target={target}
        decision={decision}
        onCancel={() => setDecision(null)}
      />
    );
  }

  return (
    <div className="space-y-3">
      <p className="text-xs leading-5 text-slate-500">
        Registra la respuesta después de confirmarla con el cliente.
      </p>

      <div className="grid gap-2">
        <button
          type="button"
          onClick={() => setDecision("autorizada")}
          className="min-h-11 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm font-semibold text-emerald-700 hover:bg-emerald-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 focus-visible:ring-offset-2"
        >
          Cliente autorizó
        </button>

        <button
          type="button"
          onClick={() => setDecision("rechazada")}
          className="min-h-11 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm font-semibold text-red-700 hover:bg-red-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-600 focus-visible:ring-offset-2"
        >
          Cliente rechazó
        </button>
      </div>
    </div>
  );
}
