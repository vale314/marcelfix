"use client";

import { useEffect, useState } from "react";

import {
  Calculator,
  CheckCircle2,
  Clock3,
  LoaderCircle,
  Send,
  XCircle,
} from "lucide-react";

export type QuotationRequestRepair = {
  repairTypeId: string;
  categoryName: string;
  repairTypeName: string;
  problemDescription: string;
};

export type QuotationResponseItem = {
  repairTypeId: string;
  partsAmount: number;
  laborAmount: number;
};

export type ReceptionQuotation = {
  requestId: string;
  technicianId: string;
  technicianName: string;
  quotedAt: string;
  items: QuotationResponseItem[];
  verificationToken: string;
};

export type QuotationStepStatus =
  | "ready"
  | "sending"
  | "waiting"
  | "received"
  | "error";

type QuotationStepProps = {
  equipment: {
    brand: string;
    model: string;
    capacity: string;
    color: string;
  };
  repairs: QuotationRequestRepair[];
  status: QuotationStepStatus;
  quotation: ReceptionQuotation | null;
  errorMessage?: string | null;
  requestExpiresAt?: number | null;
  hasExpired?: boolean;
  onSend: () => void;
  onCancelRequest: () => void;
  onRetry: () => void;
  onAccept: () => void;
  onReject: () => void;
};

const currencyFormatter = new Intl.NumberFormat("es-MX", {
  style: "currency",
  currency: "MXN",
});

const dateTimeFormatter = new Intl.DateTimeFormat("es-MX", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "America/Mexico_City",
});

export function QuotationStep({
  equipment,
  repairs,
  status,
  quotation,
  errorMessage,
  requestExpiresAt = null,
  hasExpired = false,
  onSend,
  onCancelRequest,
  onRetry,
  onAccept,
  onReject,
}: QuotationStepProps) {
  if (status === "sending" || status === "waiting") {
    return (
      <WaitingForQuotation
        isSending={status === "sending"}
        expiresAt={requestExpiresAt}
        onCancel={onCancelRequest}
      />
    );
  }

  if (status === "error") {
    return (
      <QuotationError
        message={
          errorMessage ?? "No fue posible completar la solicitud de cotización."
        }
        onRetry={onRetry}
        hasExpired={hasExpired}
      />
    );
  }

  if (status === "received") {
    if (!quotation || !isCompleteQuotation(repairs, quotation)) {
      return (
        <QuotationError
          message="La respuesta del técnico está incompleta o no corresponde con las reparaciones solicitadas."
          onRetry={onRetry}
        />
      );
    }

    return (
      <ReceivedQuotation
        repairs={repairs}
        quotation={quotation}
        onAccept={onAccept}
        onReject={onReject}
      />
    );
  }

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
      <header className="flex items-start gap-3">
        <div className="grid size-11 shrink-0 place-items-center rounded-xl bg-blue-50 text-blue-600">
          <Calculator aria-hidden="true" className="size-6" strokeWidth={1.8} />
        </div>

        <div>
          <h2 className="text-xl font-semibold text-slate-950">
            Solicitar cotización
          </h2>

          <p className="mt-1 text-sm text-slate-500">
            Envía todas las reparaciones al taller para recibir una sola
            cotización completa.
          </p>
        </div>
      </header>

      <div className="mt-6 rounded-xl border border-slate-200 bg-slate-50 p-5">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Equipo
            </p>

            <p className="mt-1 font-semibold text-slate-950">
              {equipment.brand} {equipment.model}
            </p>

            {(equipment.capacity || equipment.color) && (
              <p className="mt-1 text-sm text-slate-500">
                {[equipment.capacity, equipment.color]
                  .filter(Boolean)
                  .join(" · ")}
              </p>
            )}
          </div>
        </div>
      </div>

      <div className="mt-6">
        <p className="text-sm font-semibold text-slate-700">
          Reparaciones incluidas
        </p>

        <div className="mt-3 space-y-3">
          {repairs.map((repair, index) => (
            <article
              key={repair.repairTypeId}
              className="rounded-xl border border-slate-200 p-4"
            >
              <div className="flex items-start gap-3">
                <span className="grid size-8 shrink-0 place-items-center rounded-full bg-blue-50 text-xs font-bold text-blue-700">
                  {String(index + 1).padStart(2, "0")}
                </span>

                <div>
                  <p className="font-semibold text-slate-950">
                    {repair.repairTypeName}
                  </p>

                  <p className="mt-0.5 text-xs font-medium text-slate-500">
                    {repair.categoryName}
                  </p>

                  <p className="mt-2 text-sm leading-6 text-slate-600">
                    {repair.problemDescription}
                  </p>
                </div>
              </div>
            </article>
          ))}
        </div>
      </div>

      <div className="mt-6 rounded-lg bg-blue-50 px-4 py-3 text-sm leading-6 text-blue-700">
        El técnico deberá cotizar todas las reparaciones antes de enviar la
        respuesta. No se aceptarán cotizaciones parciales.
      </div>

      <footer className="mt-6 flex justify-end">
        <button
          type="button"
          onClick={onSend}
          disabled={repairs.length === 0}
          className="inline-flex h-11 items-center justify-center gap-2 rounded-lg bg-[var(--primary)] px-5 text-sm font-semibold text-white! transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
        >
          <Send aria-hidden="true" className="size-4" strokeWidth={1.8} />
          Enviar al técnico
        </button>
      </footer>
    </section>
  );
}

type WaitingForQuotationProps = {
  isSending: boolean;
  expiresAt: number | null;
  onCancel: () => void;
};

function WaitingForQuotation({
  isSending,
  expiresAt,
  onCancel,
}: WaitingForQuotationProps) {
  return (
    <section
      aria-live="polite"
      className="rounded-2xl border border-slate-200 bg-white p-10 text-center shadow-sm"
    >
      <div className="mx-auto grid size-14 place-items-center rounded-full bg-blue-50 text-blue-600">
        {isSending ? (
          <Send aria-hidden="true" className="size-6" strokeWidth={1.8} />
        ) : (
          <Clock3 aria-hidden="true" className="size-6" strokeWidth={1.8} />
        )}
      </div>

      <LoaderCircle
        aria-hidden="true"
        className="mx-auto mt-6 size-7 animate-spin text-blue-600"
      />

      <h2 className="mt-5 text-xl font-semibold text-slate-950">
        {isSending
          ? "Enviando solicitud..."
          : "Esperando cotización del técnico"}
      </h2>

      <p className="mx-auto mt-2 max-w-lg text-sm leading-6 text-slate-500">
        {isSending
          ? "Estamos preparando la información del equipo y sus reparaciones."
          : "La cotización aparecerá aquí cuando el técnico termine de capturar todas las reparaciones."}
      </p>

      {!isSending && expiresAt !== null && Number.isFinite(expiresAt) ? (
        <QuotationCountdown key={expiresAt} expiresAt={expiresAt} />
      ) : null}

      <p className="mx-auto mt-5 max-w-lg rounded-lg bg-amber-50 px-4 py-3 text-sm font-medium text-amber-700">
        No recargues ni cierres esta pantalla mientras esperas la respuesta.
      </p>

      <button
        type="button"
        onClick={onCancel}
        className="mt-6 text-sm font-semibold text-red-600 transition hover:underline"
      >
        Cancelar solicitud
      </button>
    </section>
  );
}

function QuotationAIPlaceholder() {
  return (
    <p role="status" className="mt-5 text-sm font-semibold text-blue-600">
      Cotizar con AI
    </p>
  );
}

function getRemainingSeconds(expiresAt: number) {
  return Math.max(0, Math.ceil((expiresAt - Date.now()) / 1_000));
}

function QuotationCountdown({ expiresAt }: { expiresAt: number }) {
  const [secondsRemaining, setSecondsRemaining] = useState(() =>
    getRemainingSeconds(expiresAt),
  );

  useEffect(() => {
    if (expiresAt <= Date.now()) {
      return;
    }

    const updateRemainingTime = () => {
      const remaining = getRemainingSeconds(expiresAt);
      setSecondsRemaining(remaining);

      if (remaining === 0) {
        window.clearInterval(intervalId);
      }
    };

    const intervalId = window.setInterval(updateRemainingTime, 1_000);

    window.addEventListener("focus", updateRemainingTime);
    document.addEventListener("visibilitychange", updateRemainingTime);

    return () => {
      window.clearInterval(intervalId);
      window.removeEventListener("focus", updateRemainingTime);
      document.removeEventListener("visibilitychange", updateRemainingTime);
    };
  }, [expiresAt]);

  if (secondsRemaining === 0) {
    return <QuotationAIPlaceholder />;
  }

  const minutes = Math.floor(secondsRemaining / 60);
  const seconds = secondsRemaining % 60;
  const time = `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;

  return (
    <div className="mt-5">
      <p className="text-sm text-slate-500">Tiempo restante</p>
      <p
        role="timer"
        aria-label="Tiempo restante para recibir la cotización"
        aria-live="off"
        className="mt-1 text-2xl font-semibold tabular-nums text-blue-600"
      >
        {time}
      </p>
    </div>
  );
}

type QuotationErrorProps = {
  message: string;
  onRetry: () => void;
  hasExpired?: boolean;
};

function QuotationError({
  message,
  onRetry,
  hasExpired = false,
}: QuotationErrorProps) {
  return (
    <section className="rounded-2xl border border-red-200 bg-white p-8 text-center shadow-sm">
      <div className="mx-auto grid size-12 place-items-center rounded-full bg-red-50 text-red-600">
        <XCircle aria-hidden="true" className="size-6" strokeWidth={1.8} />
      </div>

      <h2 className="mt-4 text-xl font-semibold text-slate-950">
        No fue posible recibir la cotización
      </h2>

      <p role="alert" className="mx-auto mt-2 max-w-lg text-sm text-red-600">
        {message}
      </p>

      {hasExpired ? <QuotationAIPlaceholder /> : null}

      <button
        type="button"
        onClick={onRetry}
        className="mt-6 h-10 rounded-lg bg-[var(--primary)] px-5 text-sm font-semibold text-white! transition hover:opacity-90"
      >
        Intentar nuevamente
      </button>
    </section>
  );
}

type ReceivedQuotationProps = {
  repairs: QuotationRequestRepair[];
  quotation: ReceptionQuotation;
  onAccept: () => void;
  onReject: () => void;
};

function ReceivedQuotation({
  repairs,
  quotation,
  onAccept,
  onReject,
}: ReceivedQuotationProps) {
  const quotationItemsByRepairType = new Map(
    quotation.items.map((item) => [item.repairTypeId, item]),
  );

  const total = quotation.items.reduce(
    (sum, item) => sum + item.partsAmount + item.laborAmount,
    0,
  );

  return (
    <section className="rounded-2xl border border-emerald-200 bg-white p-6 shadow-sm">
      <header className="flex items-start gap-3">
        <div className="grid size-11 shrink-0 place-items-center rounded-xl bg-emerald-50 text-emerald-600">
          <CheckCircle2
            aria-hidden="true"
            className="size-6"
            strokeWidth={1.8}
          />
        </div>

        <div>
          <h2 className="text-xl font-semibold text-slate-950">
            Cotización recibida
          </h2>

          <p className="mt-1 text-sm text-slate-500">
            Cotizada por {quotation.technicianName} ·{" "}
            {dateTimeFormatter.format(new Date(quotation.quotedAt))}
          </p>
        </div>
      </header>

      <div className="mt-6 overflow-hidden rounded-xl border border-slate-200">
        {repairs.map((repair, index) => {
          const item = quotationItemsByRepairType.get(repair.repairTypeId)!;

          const itemTotal = item.partsAmount + item.laborAmount;

          return (
            <article
              key={repair.repairTypeId}
              className={`p-5 ${
                index < repairs.length - 1 ? "border-b border-slate-200" : ""
              }`}
            >
              <div className="flex items-start justify-between gap-6">
                <div>
                  <p className="font-semibold text-slate-950">
                    {repair.repairTypeName}
                  </p>

                  <p className="mt-1 text-xs text-slate-500">
                    {repair.categoryName}
                  </p>
                </div>

                <p className="font-semibold text-slate-950">
                  {currencyFormatter.format(itemTotal)}
                </p>
              </div>

              <dl className="mt-4 grid grid-cols-2 gap-4 text-sm">
                <div>
                  <dt className="text-slate-500">Refacciones</dt>
                  <dd className="mt-1 font-medium text-slate-700">
                    {currencyFormatter.format(item.partsAmount)}
                  </dd>
                </div>

                <div>
                  <dt className="text-slate-500">Mano de obra</dt>
                  <dd className="mt-1 font-medium text-slate-700">
                    {currencyFormatter.format(item.laborAmount)}
                  </dd>
                </div>
              </dl>
            </article>
          );
        })}

        <div className="flex items-center justify-between bg-slate-50 px-5 py-4">
          <p className="font-semibold text-slate-700">Total de la cotización</p>

          <p className="text-xl font-bold text-slate-950">
            {currencyFormatter.format(total)}
          </p>
        </div>
      </div>

      <footer className="mt-6 flex justify-end gap-3">
        <button
          type="button"
          onClick={onReject}
          className="h-11 rounded-lg border border-red-300 bg-white px-5 text-sm font-semibold text-red-600 transition hover:bg-red-50"
        >
          Cliente rechaza
        </button>

        <button
          type="button"
          onClick={onAccept}
          className="h-11 rounded-lg bg-[var(--primary)] px-5 text-sm font-semibold text-white! transition hover:opacity-90"
        >
          Cliente acepta
        </button>
      </footer>
    </section>
  );
}

function isCompleteQuotation(
  repairs: QuotationRequestRepair[],
  quotation: ReceptionQuotation,
) {
  if (quotation.items.length !== repairs.length) {
    return false;
  }

  const quotedRepairTypeIds = new Set(
    quotation.items.map((item) => item.repairTypeId),
  );

  return repairs.every((repair) =>
    quotedRepairTypeIds.has(repair.repairTypeId),
  );
}
