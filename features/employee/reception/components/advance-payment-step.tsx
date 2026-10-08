"use client";

import {
  Banknote,
  CreditCard,
  Landmark,
  ReceiptText,
  type LucideIcon,
} from "lucide-react";

export type PaymentMethod = "efectivo" | "tarjeta" | "transferencia";

export type AdvancePaymentInformation = {
  enabled: boolean;
  amount: string;
  method: PaymentMethod | null;
};

type AdvancePaymentStepProps = {
  quotationTotal: number;
  value: AdvancePaymentInformation;
  onChange: (value: AdvancePaymentInformation) => void;
};

const currencyFormatter = new Intl.NumberFormat("es-MX", {
  style: "currency",
  currency: "MXN",
});

const paymentMethods: Array<{
  id: PaymentMethod;
  label: string;
  icon: LucideIcon;
}> = [
  {
    id: "efectivo",
    label: "Efectivo",
    icon: Banknote,
  },
  {
    id: "tarjeta",
    label: "Tarjeta",
    icon: CreditCard,
  },
  {
    id: "transferencia",
    label: "Transferencia",
    icon: Landmark,
  },
];

function roundCurrency(value: number) {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export function AdvancePaymentStep({
  quotationTotal,
  value,
  onChange,
}: AdvancePaymentStepProps) {
  const numericAmount = Number(value.amount || 0);

  const safeAmount = Number.isFinite(numericAmount) ? numericAmount : 0;

  const minimumAdvance = roundCurrency(quotationTotal * 0.5);

  const hasAmount = value.amount.trim().length > 0;

  const isBelowMinimum =
    value.enabled && hasAmount && safeAmount < minimumAdvance;

  const exceedsQuotation =
    value.enabled && hasAmount && safeAmount > quotationTotal;

  const hasInvalidAmount = isBelowMinimum || exceedsQuotation;

  const remainingBalance = Math.max(quotationTotal - safeAmount, 0);

  function setAdvanceEnabled(enabled: boolean) {
    onChange({
      enabled,
      amount: enabled ? value.amount : "",
      method: enabled ? value.method : null,
    });
  }

  function updateAmount(nextValue: string) {
    const normalizedValue = nextValue.replace(",", ".");

    if (
      normalizedValue === "" ||
      /^\d{0,10}(\.\d{0,2})?$/.test(normalizedValue)
    ) {
      onChange({
        ...value,
        amount: normalizedValue,
      });
    }
  }

  function updateMethod(method: PaymentMethod) {
    onChange({
      ...value,
      method,
    });
  }

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
      <header className="flex items-start gap-3">
        <div className="grid size-11 shrink-0 place-items-center rounded-xl bg-blue-50 text-blue-600">
          <ReceiptText
            aria-hidden="true"
            className="size-6"
            strokeWidth={1.8}
          />
        </div>

        <div>
          <h2 className="text-xl font-semibold text-slate-950">Anticipo</h2>

          <p className="mt-1 text-sm text-slate-500">
            Indica si el cliente realizará un pago al momento de registrar la
            recepción.
          </p>
        </div>
      </header>

      <div className="mt-7 grid gap-4 rounded-xl border border-slate-200 bg-slate-50 p-5 sm:grid-cols-2">
        <SummaryAmount label="Total de la cotización" amount={quotationTotal} />

        <SummaryAmount
          label="Anticipo mínimo (50%)"
          amount={minimumAdvance}
          highlighted
        />
      </div>

      <fieldset className="mt-6">
        <legend className="text-sm font-semibold text-slate-700">
          ¿El cliente dejará un anticipo?
          <span className="ml-1 text-red-500">*</span>
        </legend>

        <div className="mt-3 flex gap-3">
          <BooleanOption
            label="Sin anticipo"
            selected={!value.enabled}
            onSelect={() => setAdvanceEnabled(false)}
          />

          <BooleanOption
            label="Registrar anticipo"
            selected={value.enabled}
            onSelect={() => setAdvanceEnabled(true)}
          />
        </div>
      </fieldset>

      {value.enabled ? (
        <div className="mt-6 space-y-6 rounded-xl border border-slate-200 bg-slate-50 p-5">
          <label className="block max-w-sm">
            <span className="text-sm font-semibold text-slate-700">
              Monto del anticipo
              <span className="ml-1 text-red-500">*</span>
            </span>

            <div className="relative mt-2">
              <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm font-semibold text-slate-500">
                $
              </span>

              <input
                type="text"
                name="advancePaymentAmount"
                value={value.amount}
                onChange={(event) => updateAmount(event.target.value)}
                required
                inputMode="decimal"
                placeholder={minimumAdvance.toFixed(2)}
                aria-invalid={hasInvalidAmount}
                className={`h-11 w-full rounded-lg border bg-white pl-8 pr-3 text-sm text-slate-950 outline-none transition placeholder:text-slate-400 focus:ring-2 ${
                  hasInvalidAmount
                    ? "border-red-400 focus:border-red-500 focus:ring-red-100"
                    : "border-slate-300 focus:border-[var(--primary)] focus:ring-blue-100"
                }`}
              />
            </div>

            {!hasInvalidAmount && (
              <span className="mt-2 block text-xs text-slate-500">
                El anticipo debe cubrir al menos{" "}
                {currencyFormatter.format(minimumAdvance)}.
              </span>
            )}

            {isBelowMinimum && (
              <span className="mt-2 block text-sm font-medium text-red-600">
                El anticipo mínimo es de{" "}
                {currencyFormatter.format(minimumAdvance)}.
              </span>
            )}

            {exceedsQuotation && (
              <span className="mt-2 block text-sm font-medium text-red-600">
                El anticipo no puede ser mayor al total de la cotización.
              </span>
            )}
          </label>

          <fieldset>
            <legend className="text-sm font-semibold text-slate-700">
              Método de pago
              <span className="ml-1 text-red-500">*</span>
            </legend>

            <div className="mt-3 grid gap-3 md:grid-cols-3">
              {paymentMethods.map((paymentMethod) => {
                const Icon = paymentMethod.icon;

                const isSelected = value.method === paymentMethod.id;

                return (
                  <label
                    key={paymentMethod.id}
                    className={`flex cursor-pointer items-center gap-3 rounded-xl border-2 px-4 py-4 transition ${
                      isSelected
                        ? "border-blue-600 bg-blue-50 text-blue-700"
                        : "border-slate-200 bg-white text-slate-600 hover:border-slate-300"
                    }`}
                  >
                    <input
                      type="radio"
                      name="advancePaymentMethod"
                      value={paymentMethod.id}
                      checked={isSelected}
                      onChange={() => updateMethod(paymentMethod.id)}
                      className="sr-only"
                    />

                    <Icon
                      aria-hidden="true"
                      className="size-5 shrink-0"
                      strokeWidth={1.8}
                    />

                    <span className="text-sm font-semibold">
                      {paymentMethod.label}
                    </span>
                  </label>
                );
              })}
            </div>
          </fieldset>

          <div className="grid gap-4 border-t border-slate-200 pt-5 md:grid-cols-2">
            <SummaryAmount label="Anticipo" amount={safeAmount} highlighted />

            <SummaryAmount label="Saldo pendiente" amount={remainingBalance} />
          </div>
        </div>
      ) : (
        <div className="mt-6 rounded-xl border border-slate-200 bg-slate-50 px-5 py-4">
          <div className="flex items-center justify-between gap-4">
            <p className="text-sm text-slate-600">
              No se registrará ningún pago durante la recepción.
            </p>

            <p className="shrink-0 text-sm font-semibold text-slate-950">
              Saldo: {currencyFormatter.format(quotationTotal)}
            </p>
          </div>
        </div>
      )}
    </section>
  );
}

type BooleanOptionProps = {
  label: string;
  selected: boolean;
  onSelect: () => void;
};

function BooleanOption({ label, selected, onSelect }: BooleanOptionProps) {
  return (
    <label
      className={`cursor-pointer rounded-lg border px-4 py-3 text-sm font-semibold transition ${
        selected
          ? "border-blue-600 bg-blue-50 text-blue-700"
          : "border-slate-300 bg-white text-slate-600 hover:bg-slate-50"
      }`}
    >
      <input
        type="radio"
        name="hasAdvancePayment"
        checked={selected}
        onChange={onSelect}
        className="sr-only"
      />

      {label}
    </label>
  );
}

type SummaryAmountProps = {
  label: string;
  amount: number;
  highlighted?: boolean;
};

function SummaryAmount({
  label,
  amount,
  highlighted = false,
}: SummaryAmountProps) {
  return (
    <div>
      <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
        {label}
      </p>

      <p
        className={`mt-1 text-lg font-bold ${
          highlighted ? "text-blue-700" : "text-slate-950"
        }`}
      >
        {currencyFormatter.format(Number.isFinite(amount) ? amount : 0)}
      </p>
    </div>
  );
}
