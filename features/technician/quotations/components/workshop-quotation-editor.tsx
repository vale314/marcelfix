"use client";

import Link from "next/link";
import { ArrowLeft, CheckCircle2, LoaderCircle, Send } from "lucide-react";
import { useState, type FormEvent } from "react";

import {
  getQuotationRequestReference,
  type LiveQuotationResponseItem,
} from "@/features/quotations/lib/live-quotation-protocol";
import type { LiveQuotationEquipment } from "@/features/quotations/lib/live-quotation-protocol";
import { formatQuotationRange } from "@/features/quotations/lib/reception-quotation";

export type QuotationEditorRequest = {
  requestId: string;
  branchName: string;
  createdAt: string;
  equipment: LiveQuotationEquipment;
  repairs: Array<{
    repairTypeId: string;
    categoryName: string;
    repairTypeName: string;
    problemDescription: string;
    estimate?: { minimumAmount: number; maximumAmount: number; subfolio: string };
  }>;
};

export type QuotationEditorInput = { technicianNip: string; items: LiveQuotationResponseItem[] };
export type QuotationEditorResponse = { technicianName: string; items: LiveQuotationResponseItem[] };

type WorkshopQuotationEditorProps = {
  request: QuotationEditorRequest;
  reference?: string;
  status: "ready" | "sending" | "sent" | "error";
  response: QuotationEditorResponse | null;
  errorMessage: string | null;
  successMessage?: string | null;
  pendingConfirmation?: boolean;
  onRefresh?: () => void;
  sendResponse: (input: QuotationEditorInput) => Promise<boolean>;
};

type RepairAmounts = {
  partsAmount: string;
  laborAmount: string;
};

type RepairErrors = {
  partsAmount?: string;
  laborAmount?: string;
  total?: string;
};

const currencyFormatter = new Intl.NumberFormat("es-MX", {
  style: "currency",
  currency: "MXN",
});

const dateFormatter = new Intl.DateTimeFormat("es-MX", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "America/Mexico_City",
});

export function WorkshopQuotationEditor({
  request, reference: suppliedReference, status, response, errorMessage,
  successMessage, pendingConfirmation = false, onRefresh, sendResponse,
}: WorkshopQuotationEditorProps) {
  const [amounts, setAmounts] = useState<Record<string, RepairAmounts>>(() => {
    const initial: Record<string, RepairAmounts> = {};

    for (const repair of request.repairs) {
      initial[repair.repairTypeId] = {
        partsAmount: "",
        laborAmount: "",
      };
    }

    return initial;
  });

  const [repairErrors, setRepairErrors] = useState<
    Record<string, RepairErrors>
  >({});

  const [technicianNip, setTechnicianNip] = useState("");
  const [nipError, setNipError] = useState<string | null>(null);
  const [clientError, setClientError] = useState<string | null>(null);

  const reference = suppliedReference ?? getQuotationRequestReference(request.requestId);
  const isSending = status === "sending";
  const isSent = status === "sent";
  const fieldsLocked = isSending || isSent || response !== null || pendingConfirmation;
  const feedbackMessage = clientError ?? errorMessage;

  const totalInCents = response
    ? response.items.reduce(
        (total, item) =>
          total +
          Math.round(item.partsAmount * 100) +
          Math.round(item.laborAmount * 100),
        0,
      )
    : request.repairs.reduce((total, repair) => {
        const draft = amounts[repair.repairTypeId];

        return (
          total +
          (parseAmountInCents(draft?.partsAmount ?? "") ?? 0) +
          (parseAmountInCents(draft?.laborAmount ?? "") ?? 0)
        );
      }, 0);

  function changeAmount(
    repairTypeId: string,
    field: keyof RepairAmounts,
    value: string,
  ) {
    setAmounts((previous) => ({
      ...previous,
      [repairTypeId]: {
        ...(previous[repairTypeId] ?? {
          partsAmount: "",
          laborAmount: "",
        }),
        [field]: value,
      },
    }));

    setRepairErrors((previous) => {
      if (!previous[repairTypeId]) {
        return previous;
      }

      const nextError = { ...previous[repairTypeId] };
      delete nextError[field];
      delete nextError.total;

      return {
        ...previous,
        [repairTypeId]: nextError,
      };
    });

    setClientError(null);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (isSending || isSent) {
      return;
    }

    setClientError(null);

    if (response) {
      const sent = await sendResponse({
        technicianNip: "",
        items: response.items,
      });

      if (sent) {
        setTechnicianNip("");
      }

      return;
    }

    const nextErrors: Record<string, RepairErrors> = {};
    const items: LiveQuotationResponseItem[] = [];

    for (const repair of request.repairs) {
      const draft = amounts[repair.repairTypeId];
      const partsInCents = parseAmountInCents(draft?.partsAmount ?? "");
      const laborInCents = parseAmountInCents(draft?.laborAmount ?? "");
      const errors: RepairErrors = {};

      if (partsInCents === null) {
        errors.partsAmount =
          "Ingresa un importe válido con máximo 2 decimales.";
      }

      if (laborInCents === null) {
        errors.laborAmount =
          "Ingresa un importe válido con máximo 2 decimales.";
      }

      if (partsInCents !== null && laborInCents !== null) {
        if (partsInCents + laborInCents <= 0) {
          errors.total = "El total de esta reparación debe ser mayor que cero.";
        } else {
          items.push({
            repairTypeId: repair.repairTypeId,
            partsAmount: partsInCents / 100,
            laborAmount: laborInCents / 100,
          });
        }
      }

      if (Object.keys(errors).length > 0) {
        nextErrors[repair.repairTypeId] = errors;
      }
    }

    const nip = technicianNip.trim();
    const invalidNip = !/^\d{4}$/.test(nip);

    setRepairErrors(nextErrors);
    setNipError(invalidNip ? "Ingresa tu NIP de 4 dígitos." : null);

    if (Object.keys(nextErrors).length > 0 || invalidNip) {
      setClientError("Revisa los importes y el NIP antes de enviar.");
      return;
    }

    const sent = await sendResponse({
      technicianNip: nip,
      items,
    });

    if (sent) {
      setTechnicianNip("");
    }
  }

  return (
    <div className="space-y-6">
      <header>
        <Link
          href="/tecnico/cotizaciones"
          className="inline-flex items-center gap-2 text-sm text-slate-500 hover:text-slate-900"
        >
          <ArrowLeft aria-hidden="true" className="size-4" />
          Volver a solicitudes
        </Link>

        <h1 className="mt-4 text-2xl font-bold text-slate-900">
          Cotizar equipo
        </h1>

        <p className="mt-2 text-sm text-slate-500">
          Captura la cotización de todas las reparaciones y envíala a la
          sucursal.
        </p>
      </header>

      <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-xs font-semibold text-primary">{reference}</p>

            <h2 className="mt-2 break-words text-lg font-semibold text-slate-900">
              {request.equipment.brand} {request.equipment.model}
            </h2>

            <p className="mt-1 text-sm text-slate-500">{request.branchName}</p>
          </div>

          <div className="text-sm text-slate-500">
            <p>Solicitud recibida</p>
            <time dateTime={request.createdAt}>
              {dateFormatter.format(new Date(request.createdAt))}
            </time>
          </div>
        </div>

        <dl className="mt-5 grid gap-4 border-t border-slate-100 pt-5 sm:grid-cols-2 lg:grid-cols-3">
          {[
            ["Número de modelo", request.equipment.modelNumber],
            ["Capacidad", request.equipment.capacity],
            ["Color", request.equipment.color],
            ["IMEI", request.equipment.imei],
            ["Número de serie", request.equipment.serialNumber],
          ].map(([label, value]) => (
            <div key={label}>
              <dt className="text-xs text-slate-500">{label}</dt>
              <dd className="mt-1 break-words text-sm text-slate-900">
                {value || "No indicado"}
              </dd>
            </div>
          ))}
        </dl>

        <div className="mt-5 border-t border-slate-100 pt-5">
          <h3 className="text-sm font-semibold text-slate-900">
            Problema general
          </h3>

          <p className="mt-2 whitespace-pre-wrap break-words text-sm text-slate-600">
            {request.equipment.generalDescription}
          </p>
        </div>
      </section>

      {isSent && response && (
        <section
          role="status"
          className="flex items-start gap-3 rounded-xl border border-emerald-200 bg-emerald-50 p-5"
        >
          <CheckCircle2
            aria-hidden="true"
            className="mt-0.5 size-5 shrink-0 text-emerald-600"
          />

          <div>
            <h2 className="font-semibold text-emerald-900">
              Cotización enviada
            </h2>

            <p className="mt-1 text-sm text-emerald-800">
              Técnico: {response.technicianName}.
              {successMessage && <span className="mt-2 block">{successMessage}</span>}
            </p>
          </div>
        </section>
      )}

      <form noValidate onSubmit={handleSubmit} className="space-y-6">
        {feedbackMessage && (
          <p
            role="alert"
            className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700"
          >
            {feedbackMessage}
          </p>
        )}
        {onRefresh && <button type="button" onClick={onRefresh} disabled={isSending} className="rounded text-sm font-semibold text-primary hover:underline focus-visible:ring-2 focus-visible:ring-primary">Actualizar solicitud</button>}

        {request.repairs.map((repair, index) => {
          const draft = amounts[repair.repairTypeId];
          const errors = repairErrors[repair.repairTypeId];
          const id = `quote-${request.requestId}-${repair.repairTypeId}`;

          const repairTotalInCents =
            (parseAmountInCents(draft?.partsAmount ?? "") ?? 0) +
            (parseAmountInCents(draft?.laborAmount ?? "") ?? 0);

          return (
            <section
              key={repair.repairTypeId}
              aria-labelledby={`${id}-title`}
              className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6"
            >
              <div className="flex items-start gap-3">
                <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-primary/10 text-sm font-semibold text-primary">
                  {index + 1}
                </span>

                <div className="min-w-0">
                  <h2
                    id={`${id}-title`}
                    className="break-words font-semibold text-slate-900"
                  >
                    {repair.repairTypeName}
                  </h2>

                  <p className="mt-1 text-xs text-slate-500">
                    {repair.categoryName}
                  </p>
                </div>
              </div>

              <div className="mt-4 rounded-lg bg-slate-50 p-4">
                <p className="text-xs font-semibold text-slate-500">
                  Problema reportado
                </p>

                <p className="mt-2 whitespace-pre-wrap break-words text-sm text-slate-700">
                  {repair.problemDescription}
                </p>
              </div>

              {repair.estimate && (
                <div className="mt-5 rounded-xl border border-blue-200 bg-blue-50 p-4 text-sm text-blue-900">
                  <p className="font-semibold">{repair.estimate.subfolio} · Cotización por AI</p>
                  <p className="mt-2 font-semibold">{formatQuotationRange(repair.estimate)}</p>
                  <p className="mt-2">Si el total de refacción y honorarios queda dentro de este rango, se autoriza automáticamente. Si queda por debajo o por encima, se solicitará la respuesta del cliente.</p>
                  {repairTotalInCents > 0 && <p className="mt-2 font-medium">{
                    repairTotalInCents >= Math.round(repair.estimate.minimumAmount * 100) && repairTotalInCents <= Math.round(repair.estimate.maximumAmount * 100)
                      ? "Con este importe: autorización automática al guardar."
                      : "Con este importe: quedará esperando al cliente."
                  }</p>}
                </div>
              )}

              <div className="mt-5 grid items-start gap-4 sm:grid-cols-3">
                <MoneyField
                  id={`${id}-parts`}
                  label="Refacción"
                  value={draft?.partsAmount ?? ""}
                  disabled={fieldsLocked}
                  error={errors?.partsAmount}
                  onChange={(value) =>
                    changeAmount(repair.repairTypeId, "partsAmount", value)
                  }
                />

                <MoneyField
                  id={`${id}-labor`}
                  label="Honorarios"
                  value={draft?.laborAmount ?? ""}
                  disabled={fieldsLocked}
                  error={errors?.laborAmount}
                  onChange={(value) =>
                    changeAmount(repair.repairTypeId, "laborAmount", value)
                  }
                />

                <div>
                  <p className="text-sm font-medium text-slate-700">
                    Total de reparación
                  </p>

                  <p className="mt-2 rounded-lg bg-slate-50 px-4 py-2.5 text-lg font-semibold text-slate-900">
                    {currencyFormatter.format(repairTotalInCents / 100)}
                  </p>

                  {errors?.total && (
                    <p className="mt-2 text-xs text-red-600">{errors.total}</p>
                  )}
                </div>
              </div>
            </section>
          );
        })}

        <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
          <div className="flex flex-col justify-between gap-6 sm:flex-row sm:items-end">
            <div className="w-full sm:max-w-xs">
              {response ? (
                <>
                  <p className="text-sm text-slate-500">Técnico</p>
                  <p className="mt-1 font-semibold text-slate-900">
                    {response.technicianName}
                  </p>
                </>
              ) : (
                <>
                  <label
                    htmlFor="quotation-technician-nip"
                    className="text-sm font-medium text-slate-700"
                  >
                    Tu NIP de técnico
                  </label>

                  <input
                    id="quotation-technician-nip"
                    type="password"
                    inputMode="numeric"
                    autoComplete="off"
                    required
                    maxLength={4}
                    value={technicianNip}
                    disabled={fieldsLocked}
                    aria-invalid={Boolean(nipError)}
                    aria-describedby={
                      nipError ? "quotation-technician-nip-error" : undefined
                    }
                    onChange={(event) => {
                      setTechnicianNip(
                        event.target.value.replace(/\D/g, "").slice(0, 4),
                      );
                      setNipError(null);
                      setClientError(null);
                    }}
                    className="mt-2 w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/20 disabled:bg-slate-50"
                    placeholder="4 dígitos"
                  />

                  {nipError && (
                    <p
                      id="quotation-technician-nip-error"
                      className="mt-2 text-xs text-red-600"
                    >
                      {nipError}
                    </p>
                  )}
                </>
              )}
            </div>

            <div className="sm:text-right">
              <p className="text-sm text-slate-500">Total de la cotización</p>

              <p className="mt-1 text-2xl font-bold text-slate-900">
                {currencyFormatter.format(totalInCents / 100)}
              </p>
            </div>
          </div>

          {response && status === "error" && (
            <p className="mt-4 text-sm text-slate-600">
              Puedes reintentar el envío de esta misma cotización.
            </p>
          )}

          <div className="mt-6 flex justify-end border-t border-slate-100 pt-5">
            {isSent ? (
              <Link
                href="/tecnico/cotizaciones"
                className="rounded-lg bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground hover:bg-primary/90"
              >
                Volver a solicitudes
              </Link>
            ) : (
              <button
                type="submit"
                disabled={isSending}
                className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto"
              >
                {isSending ? (
                  <LoaderCircle
                    aria-hidden="true"
                    className="size-4 animate-spin"
                  />
                ) : (
                  <Send aria-hidden="true" className="size-4" />
                )}

                {isSending
                  ? "Enviando..."
                  : response || pendingConfirmation
                    ? "Reintentar envío"
                    : "Enviar cotización completa"}
              </button>
            )}
          </div>
        </section>
      </form>
    </div>
  );
}

type MoneyFieldProps = {
  id: string;
  label: string;
  value: string;
  disabled: boolean;
  error?: string;
  onChange: (value: string) => void;
};

function MoneyField({
  id,
  label,
  value,
  disabled,
  error,
  onChange,
}: MoneyFieldProps) {
  return (
    <div>
      <label htmlFor={id} className="text-sm font-medium text-slate-700">
        {label}
      </label>

      <div className="relative mt-2">
        <span
          aria-hidden="true"
          className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-slate-400"
        >
          $
        </span>

        <input
          id={id}
          type="text"
          inputMode="decimal"
          autoComplete="off"
          required
          maxLength={16}
          value={value}
          disabled={disabled}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? `${id}-error` : undefined}
          onChange={(event) => onChange(event.target.value)}
          placeholder="0.00"
          className="w-full rounded-lg border border-slate-200 py-2.5 pl-7 pr-3 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/20 disabled:bg-slate-50"
        />
      </div>

      {error && (
        <p id={`${id}-error`} className="mt-2 text-xs text-red-600">
          {error}
        </p>
      )}
    </div>
  );
}

function parseAmountInCents(value: string): number | null {
  const normalized = value.trim().replace(",", ".");

  if (!/^\d+(?:\.\d{1,2})?$/.test(normalized)) {
    return null;
  }

  const [whole, fraction = ""] = normalized.split(".");
  const cents = Number(whole) * 100 + Number(fraction.padEnd(2, "0"));

  if (!Number.isSafeInteger(cents) || cents < 0 || cents > 999_999_999_999) {
    return null;
  }

  return cents;
}
