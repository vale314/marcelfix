"use client";

import { Phone, ShieldCheck, UserRound } from "lucide-react";

export type CustomerInformation = {
  fullName: string;
  phone: string;
};

type CustomerInformationStepProps = {
  value: CustomerInformation;
  onChange: (value: CustomerInformation) => void;
};

export function CustomerInformationStep({
  value,
  onChange,
}: CustomerInformationStepProps) {
  function updateField<Field extends keyof CustomerInformation>(
    field: Field,
    nextValue: CustomerInformation[Field],
  ) {
    onChange({
      ...value,
      [field]: nextValue,
    });
  }

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
      <header className="flex items-start gap-3">
        <div className="grid size-11 shrink-0 place-items-center rounded-xl bg-blue-50 text-blue-600">
          <UserRound aria-hidden="true" className="size-6" strokeWidth={1.8} />
        </div>

        <div>
          <h2 className="text-xl font-semibold text-slate-950">
            Información del cliente
          </h2>

          <p className="mt-1 text-sm text-slate-500">
            Captura los datos de contacto de la persona que entrega el equipo.
          </p>
        </div>
      </header>

      <div className="mt-7 grid gap-5 md:grid-cols-2">
        <label>
          <span className="text-sm font-semibold text-slate-700">
            Nombre completo
            <span className="ml-1 text-red-500">*</span>
          </span>

          <div className="relative mt-2">
            <UserRound
              aria-hidden="true"
              className="pointer-events-none absolute left-3 top-1/2 size-5 -translate-y-1/2 text-slate-400"
              strokeWidth={1.8}
            />

            <input
              type="text"
              name="customerName"
              value={value.fullName}
              onChange={(event) => updateField("fullName", event.target.value)}
              required
              autoComplete="name"
              maxLength={150}
              placeholder="Nombre y apellidos"
              className="h-11 w-full rounded-lg border border-slate-300 bg-white pl-10 pr-3 text-sm text-slate-950 outline-none transition placeholder:text-slate-400 focus:border-[var(--primary)] focus:ring-2 focus:ring-blue-100"
            />
          </div>
        </label>

        <label>
          <span className="text-sm font-semibold text-slate-700">
            Número de teléfono
            <span className="ml-1 text-red-500">*</span>
          </span>

          <div className="relative mt-2">
            <Phone
              aria-hidden="true"
              className="pointer-events-none absolute left-3 top-1/2 size-5 -translate-y-1/2 text-slate-400"
              strokeWidth={1.8}
            />

            <input
              type="tel"
              name="customerPhone"
              value={value.phone}
              onChange={(event) =>
                updateField("phone", normalizeMexicanPhone(event.target.value))
              }
              required
              inputMode="numeric"
              autoComplete="tel"
              maxLength={10}
              pattern="[0-9]{10}"
              placeholder="10 dígitos"
              className="h-11 w-full rounded-lg border border-slate-300 bg-white pl-10 pr-3 text-sm text-slate-950 outline-none transition placeholder:text-slate-400 focus:border-[var(--primary)] focus:ring-2 focus:ring-blue-100"
            />
          </div>

          <span className="mt-2 block text-xs text-slate-500">
            Ingresa el número a 10 dígitos, sin espacios.
          </span>
        </label>
      </div>

      <div className="mt-6 flex items-start gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4">
        <ShieldCheck
          aria-hidden="true"
          className="mt-0.5 size-5 shrink-0 text-slate-500"
          strokeWidth={1.8}
        />

        <p className="text-sm leading-6 text-slate-600">
          Estos datos se utilizarán para identificar la recepción y contactar al
          cliente sobre el avance de su equipo.
        </p>
      </div>
    </section>
  );
}

function normalizeMexicanPhone(value: string) {
  const digits = value.replace(/\D/g, "");

  if (digits.startsWith("52") && digits.length > 10) {
    return digits.slice(2, 12);
  }

  return digits.slice(0, 10);
}
