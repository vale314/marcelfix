"use client";

import { Smartphone } from "lucide-react";

export type EquipmentInformation = {
  brand: string;
  model: string;
  modelNumber: string;
  capacity: string;
  color: string;
  imei: string;
  serialNumber: string;
  generalDescription: string;
};

type EquipmentInformationStepProps = {
  value: EquipmentInformation;
  onChange: (value: EquipmentInformation) => void;
};

export function EquipmentInformationStep({
  value,
  onChange,
}: EquipmentInformationStepProps) {
  function updateField<Field extends keyof EquipmentInformation>(
    field: Field,
    nextValue: EquipmentInformation[Field],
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
          <Smartphone aria-hidden="true" className="size-6" strokeWidth={1.8} />
        </div>

        <div>
          <h2 className="text-xl font-semibold text-slate-950">
            Información del equipo
          </h2>

          <p className="mt-1 text-sm text-slate-500">
            Captura los datos principales del equipo que entrega el cliente.
          </p>
        </div>
      </header>

      <div className="mt-7 grid gap-5 md:grid-cols-2 xl:grid-cols-3">
        <TextField
          label="Marca"
          name="brand"
          value={value.brand}
          placeholder="Ej. Apple"
          required
          onChange={(nextValue) => updateField("brand", nextValue)}
        />

        <TextField
          label="Modelo"
          name="model"
          value={value.model}
          placeholder="Ej. iPhone 14 Pro"
          required
          onChange={(nextValue) => updateField("model", nextValue)}
        />

        <TextField
          label="Número de modelo"
          name="modelNumber"
          value={value.modelNumber}
          placeholder="Ej. A2890"
          onChange={(nextValue) => updateField("modelNumber", nextValue)}
        />

        <TextField
          label="Capacidad"
          name="capacity"
          value={value.capacity}
          placeholder="Ej. 256 GB"
          onChange={(nextValue) => updateField("capacity", nextValue)}
        />

        <TextField
          label="Color"
          name="color"
          value={value.color}
          placeholder="Ej. Negro"
          onChange={(nextValue) => updateField("color", nextValue)}
        />

        <TextField
          label="IMEI"
          name="imei"
          value={value.imei}
          placeholder="15 dígitos"
          inputMode="numeric"
          maxLength={15}
          onChange={(nextValue) =>
            updateField("imei", nextValue.replace(/\D/g, "").slice(0, 15))
          }
        />

        <TextField
          label="Número de serie"
          name="serialNumber"
          value={value.serialNumber}
          placeholder="Número de serie del equipo"
          className="md:col-span-2 xl:col-span-1"
          onChange={(nextValue) => updateField("serialNumber", nextValue)}
        />
      </div>
    </section>
  );
}

type TextFieldProps = {
  label: string;
  name: string;
  value: string;
  placeholder: string;
  required?: boolean;
  inputMode?: "text" | "numeric";
  maxLength?: number;
  className?: string;
  onChange: (value: string) => void;
};

function TextField({
  label,
  name,
  value,
  placeholder,
  required = false,
  inputMode = "text",
  maxLength = 120,
  className,
  onChange,
}: TextFieldProps) {
  return (
    <label className={className}>
      <span className="text-sm font-semibold text-slate-700">
        {label}

        {required && <span className="ml-1 text-red-500">*</span>}
      </span>

      <input
        type="text"
        name={name}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        required={required}
        inputMode={inputMode}
        maxLength={maxLength}
        autoComplete="off"
        placeholder={placeholder}
        className="mt-2 h-11 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-950 outline-none transition placeholder:text-slate-400 focus:border-[var(--primary)] focus:ring-2 focus:ring-blue-100"
      />
    </label>
  );
}
