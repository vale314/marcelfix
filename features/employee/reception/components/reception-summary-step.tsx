"use client";

import {
  Banknote,
  Camera,
  CheckCircle2,
  KeyRound,
  LoaderCircle,
  Pencil,
  ShieldCheck,
  Smartphone,
  UserRound,
  Wrench,
  type LucideIcon,
} from "lucide-react";
import type { FormEvent, ReactNode } from "react";
import { AiQuotationReferences } from "@/features/employee/reception/components/ai-quotation-references";

import type {
  AdvancePaymentInformation,
  PaymentMethod,
} from "@/features/employee/reception/components/advance-payment-step";
import type { CustomerInformation } from "@/features/employee/reception/components/customer-information-step";
import type { EquipmentInformation } from "@/features/employee/reception/components/equipment-information-step";
import type { PhysicalConditionInformation } from "@/features/employee/reception/components/physical-condition-step";
import type {
  QuotationRequestRepair,
  ReceptionQuotation,
} from "@/features/employee/reception/components/quotation-step";
import type {
  DeviceLockType,
  SecurityInformation,
} from "@/features/employee/reception/components/security-information-step";
import type { ReceptionStepId } from "@/features/employee/reception/components/reception-progress";

import { getQuotationItemRange, getQuotationRange, formatQuotationRange, getRemainingQuotationRange } from "@/features/quotations/lib/reception-quotation";

type ReceptionSummaryStepProps = {
  branchName: string;
  equipment: EquipmentInformation;
  repairs: QuotationRequestRepair[];
  quotation: ReceptionQuotation;
  customer: CustomerInformation;
  physicalCondition: PhysicalConditionInformation;
  security: SecurityInformation;
  advancePayment: AdvancePaymentInformation;
  employeeNip: string;
  isSubmitting: boolean;
  submissionError?: string | null;
  onEmployeeNipChange: (nip: string) => void;
  onEditStep: (step: ReceptionStepId) => void;
  onSubmit: () => void;
};

const currencyFormatter = new Intl.NumberFormat("es-MX", {
  style: "currency",
  currency: "MXN",
});

const paymentMethodLabels: Record<PaymentMethod, string> = {
  efectivo: "Efectivo",
  tarjeta: "Tarjeta",
  transferencia: "Transferencia",
};

const lockTypeLabels: Record<DeviceLockType, string> = {
  none: "Sin bloqueo",
  pin: "PIN",
  password: "Contraseña",
  pattern: "Patrón 3×3",
};

export function ReceptionSummaryStep({
  branchName,
  equipment,
  repairs,
  quotation,
  customer,
  physicalCondition,
  security,
  advancePayment,
  employeeNip,
  isSubmitting,
  submissionError,
  onEmployeeNipChange,
  onEditStep,
  onSubmit,
}: ReceptionSummaryStepProps) {
  const quotationItemsByRepairType = new Map(
    quotation.items.map((item) => [item.repairTypeId, item]),
  );

  const quotationRange = getQuotationRange(quotation);

  const advanceAmount = advancePayment.enabled
    ? Number(advancePayment.amount || 0)
    : 0;

  const remainingBalance = getRemainingQuotationRange(quotationRange, advanceAmount);

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (employeeNip.length !== 4 || isSubmitting) {
      return;
    }

    onSubmit();
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="flex items-start gap-3">
          <div className="grid size-11 shrink-0 place-items-center rounded-xl bg-emerald-50 text-emerald-600">
            <CheckCircle2
              aria-hidden="true"
              className="size-6"
              strokeWidth={1.8}
            />
          </div>

          <div>
            <h2 className="text-xl font-semibold text-slate-950">
              Revisa la recepción
            </h2>

            <p className="mt-1 text-sm text-slate-500">
              Confirma que toda la información sea correcta antes de crear el
              folio y sus reparaciones.
            </p>
          </div>
        </div>

        <div className="mt-6 rounded-xl border border-blue-200 bg-blue-50 px-5 py-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-blue-600">
            Sucursal de recepción
          </p>

          <p className="mt-1 font-semibold text-blue-950">{branchName}</p>
        </div>
      </section>

      <SummarySection
        icon={Smartphone}
        title="Equipo"
        onEdit={() => onEditStep("equipment")}
      >
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          <InformationItem label="Marca" value={equipment.brand} />
          <InformationItem label="Modelo" value={equipment.model} />

          <InformationItem
            label="Número de modelo"
            value={equipment.modelNumber || "No registrado"}
          />

          <InformationItem
            label="Capacidad"
            value={equipment.capacity || "No registrada"}
          />

          <InformationItem
            label="Color"
            value={equipment.color || "No registrado"}
          />

          <InformationItem
            label="IMEI"
            value={equipment.imei || "No registrado"}
          />

          <InformationItem
            label="Número de serie"
            value={equipment.serialNumber || "No registrado"}
          />
        </div>

        <div className="mt-5 border-t border-slate-200 pt-5">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            Descripción general
          </p>

          <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-slate-700">
            {equipment.generalDescription}
          </p>
        </div>
      </SummarySection>

      <SummarySection
        icon={Wrench}
        title="Reparaciones y cotización"
        onEdit={() => onEditStep("repairs")}
      >
        <div className="space-y-4">
          {repairs.map((repair, index) => {
            const quotationItem = quotationItemsByRepairType.get(
              repair.repairTypeId,
            );

            const repairTotal = quotationItem
              ? getQuotationItemRange(quotationItem)
              : { minimumAmount: 0, maximumAmount: 0 };

            return (
              <article
                key={repair.repairTypeId}
                className="rounded-xl border border-slate-200 bg-slate-50 p-4"
              >
                <div className="flex flex-col items-start justify-between gap-3 sm:flex-row sm:gap-5">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wide text-blue-600">
                      Reparación {String(index + 1).padStart(2, "0")}
                    </p>

                    <p className="mt-1 font-semibold text-slate-950">
                      {repair.repairTypeName}
                    </p>

                    <p className="mt-1 text-xs text-slate-500">
                      {repair.categoryName}
                    </p>
                  </div>

                  <p className="font-semibold text-slate-950 sm:max-w-[55%] sm:text-right">
                    {formatQuotationRange(repairTotal)}
                  </p>
                </div>

                <p className="mt-3 text-sm leading-6 text-slate-600">
                  {repair.problemDescription}
                </p>
                {quotationItem && "references" in quotationItem && <AiQuotationReferences references={quotationItem.references} />}
              </article>
            );
          })}
        </div>

        <div className="mt-5 flex flex-col gap-4 border-t border-slate-200 pt-5 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              {quotation.source === "ai" ? "Origen de la cotización" : "Técnico"}
            </p>

            <p className="mt-1 text-sm font-semibold text-slate-700">
              {quotation.source === "ai" ? "Cotización por AI · pendiente de validación del técnico" : quotation.technicianName}
            </p>
          </div>

          <div className="sm:max-w-[60%] sm:text-right">
            <p className="text-sm font-semibold text-slate-600">Total</p>

            <p className="mt-1 text-2xl font-bold text-slate-950">
              {formatQuotationRange(quotationRange)}
            </p>
          </div>
        </div>
      </SummarySection>

      <SummarySection
        icon={UserRound}
        title="Cliente"
        onEdit={() => onEditStep("customer")}
      >
        <div className="grid gap-4 md:grid-cols-2">
          <InformationItem label="Nombre completo" value={customer.fullName} />

          <InformationItem
            label="Teléfono"
            value={formatPhone(customer.phone)}
          />
        </div>
      </SummarySection>

      <SummarySection
        icon={Camera}
        title="Estado físico"
        onEdit={() => onEditStep("physicalCondition")}
      >
        <div className="grid gap-4 md:grid-cols-2">
          <InformationItem
            label="Daños visibles"
            value={physicalCondition.hasVisibleDamage ? "Sí" : "No"}
          />

          <InformationItem
            label="Fotografías"
            value={`${physicalCondition.photos.length} de 4`}
          />
        </div>

        <div className="mt-5 border-t border-slate-200 pt-5">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            Descripción
          </p>

          <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-slate-700">
            {physicalCondition.description}
          </p>
        </div>
      </SummarySection>

      <SummarySection
        icon={ShieldCheck}
        title="Seguridad"
        onEdit={() => onEditStep("security")}
      >
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          <InformationItem
            label="Método de bloqueo"
            value={lockTypeLabels[security.lockType]}
          />

          <InformationItem
            label="Dato de desbloqueo"
            value={
              security.lockType === "none"
                ? "No requerido"
                : "Registrado y oculto"
            }
          />

          <InformationItem
            label="Biometría"
            value={security.biometricsEnabled ? "Configurada" : "No indicada"}
          />

          <InformationItem
            label="Cuentas vinculadas"
            value={getLinkedAccountsLabel(security)}
          />
        </div>

        {security.notes && (
          <div className="mt-5 border-t border-slate-200 pt-5">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Notas
            </p>

            <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-slate-700">
              {security.notes}
            </p>
          </div>
        )}

        <p className="mt-5 rounded-lg bg-blue-50 px-4 py-3 text-sm text-blue-700">
          Los códigos, contraseñas y patrones permanecen ocultos en este
          resumen.
        </p>
      </SummarySection>

      <SummarySection
        icon={Banknote}
        title="Anticipo"
        onEdit={() => onEditStep("advancePayment")}
      >
        {advancePayment.enabled && advancePayment.method ? (
          <div className="grid gap-4 md:grid-cols-3">
            <InformationItem
              label="Monto"
              value={currencyFormatter.format(advanceAmount)}
            />

            <InformationItem
              label="Método"
              value={paymentMethodLabels[advancePayment.method]}
            />

            <InformationItem
              label={quotation.source === "ai" ? "Saldo pendiente estimado" : "Saldo pendiente"}
              value={formatQuotationRange(remainingBalance)}
            />
          </div>
        ) : (
          <p className="text-sm text-slate-600">
            No se registrará anticipo. El saldo pendiente será de{" "}
            <span className="font-semibold text-slate-950">
              {formatQuotationRange(quotationRange)}
            </span>
            .
          </p>
        )}
      </SummarySection>

      <section className="rounded-2xl border border-blue-200 bg-white p-6 shadow-sm">
        <div className="flex items-start gap-3">
          <div className="grid size-11 shrink-0 place-items-center rounded-xl bg-blue-50 text-blue-600">
            <KeyRound aria-hidden="true" className="size-6" strokeWidth={1.8} />
          </div>

          <div>
            <h2 className="text-lg font-semibold text-slate-950">
              Confirma con tu NIP
            </h2>

            <p className="mt-1 text-sm text-slate-500">
              El NIP identifica al empleado que registra esta recepción.
            </p>
          </div>
        </div>

        <label className="mt-6 block max-w-xs">
          <span className="text-sm font-semibold text-slate-700">
            NIP del empleado
            <span className="ml-1 text-red-500">*</span>
          </span>

          <input
            type="password"
            value={employeeNip}
            onChange={(event) =>
              onEmployeeNipChange(
                event.target.value.replace(/\D/g, "").slice(0, 4),
              )
            }
            required
            inputMode="numeric"
            pattern="[0-9]{4}"
            maxLength={4}
            autoComplete="off"
            disabled={isSubmitting}
            placeholder="••••"
            className="mt-2 h-12 w-full rounded-lg border border-slate-300 bg-white px-4 text-center font-mono text-lg font-semibold tracking-[0.5em] text-slate-950 outline-none transition placeholder:tracking-[0.5em] focus:border-[var(--primary)] focus:ring-2 focus:ring-blue-100 disabled:bg-slate-100"
          />
        </label>

        {submissionError && (
          <p
            role="alert"
            className="mt-5 rounded-lg bg-red-50 px-4 py-3 text-sm font-medium text-red-700"
          >
            {submissionError}
          </p>
        )}

        <div className="mt-6 flex items-center justify-between gap-6 border-t border-slate-200 pt-5">
          <p className="max-w-2xl text-sm leading-6 text-slate-500">
            Al confirmar se crearán el folio, las reparaciones, la cotización,
            el estado físico, la seguridad, las fotografías, el anticipo y la
            auditoría correspondiente.
          </p>

          <button
            type="submit"
            disabled={employeeNip.length !== 4 || isSubmitting}
            className="inline-flex h-11 shrink-0 items-center justify-center gap-2 rounded-lg bg-[var(--primary)] px-6 text-sm font-semibold text-white! transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {isSubmitting && (
              <LoaderCircle
                aria-hidden="true"
                className="size-4 animate-spin"
              />
            )}

            {isSubmitting ? "Registrando..." : "Confirmar recepción"}
          </button>
        </div>
      </section>
    </form>
  );
}

type SummarySectionProps = {
  icon: LucideIcon;
  title: string;
  children: ReactNode;
  onEdit: () => void;
};

function SummarySection({
  icon: Icon,
  title,
  children,
  onEdit,
}: SummarySectionProps) {
  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
      <header className="flex items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <Icon
            aria-hidden="true"
            className="size-5 text-slate-500"
            strokeWidth={1.8}
          />

          <h2 className="text-lg font-semibold text-slate-950">{title}</h2>
        </div>

        <button
          type="button"
          onClick={onEdit}
          className="inline-flex items-center gap-2 text-sm font-semibold text-blue-600 transition hover:underline"
        >
          <Pencil aria-hidden="true" className="size-4" strokeWidth={1.8} />
          Editar
        </button>
      </header>

      <div className="mt-5 border-t border-slate-200 pt-5">{children}</div>
    </section>
  );
}

type InformationItemProps = {
  label: string;
  value: string;
};

function InformationItem({ label, value }: InformationItemProps) {
  return (
    <div>
      <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
        {label}
      </p>

      <p className="mt-1 text-sm font-semibold text-slate-800">{value}</p>
    </div>
  );
}

function getLinkedAccountsLabel(security: SecurityInformation) {
  const accounts: string[] = [];

  if (security.googleCredentialsEnabled) {
    accounts.push("Google");
  }

  if (security.appleCredentialsEnabled) {
    accounts.push("Apple");
  }

  return accounts.length > 0 ? accounts.join(" y ") : "Ninguna";
}

function formatPhone(phone: string) {
  if (phone.length !== 10) {
    return phone;
  }

  return `${phone.slice(0, 2)} ${phone.slice(2, 6)} ${phone.slice(6)}`;
}
