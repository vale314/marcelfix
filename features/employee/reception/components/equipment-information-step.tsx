"use client";

import { Smartphone } from "lucide-react";
import { useCallback, useState } from "react";

import { CreateCatalogEquipmentModal } from "@/features/employee/reception/components/create-catalog-equipment-modal";
import type { EquipmentCatalog } from "@/features/employee/reception/hooks/use-equipment-catalog";
import {
  CatalogAutocomplete,
  CATALOG_INPUT_CLASS_NAME,
} from "@/features/equipment-catalog/components/catalog-autocomplete";
import type {
  EquipmentCatalogOption,
  SavedCatalogEquipment,
} from "@/features/equipment-catalog/lib/equipment-catalog";

export type EquipmentInformation = {
  catalogBrandId: string;
  catalogModelId: string;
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
  deviceCatalog: EquipmentCatalog;
  brandQuery: string;
  modelQuery: string;
  onBrandQueryChange: (query: string) => void;
  onModelQueryChange: (query: string) => void;
};

export function EquipmentInformationStep({
  value,
  onChange,
  deviceCatalog,
  brandQuery,
  modelQuery,
  onBrandQueryChange,
  onModelQueryChange,
}: EquipmentInformationStepProps) {
  const [modalOpen, setModalOpen] = useState(false);
  const [catalogMessage, setCatalogMessage] = useState<string | null>(null);
  const closeModal = useCallback(() => setModalOpen(false), []);
  const selectedBrand = value.catalogBrandId
    ? { id: value.catalogBrandId, name: value.brand }
    : null;
  const selectedModel = value.catalogModelId
    ? { id: value.catalogModelId, name: value.model }
    : null;

  function updateField<Field extends keyof EquipmentInformation>(
    field: Field,
    next: EquipmentInformation[Field],
  ) {
    onChange({ ...value, [field]: next });
  }

  function selectBrand(brand: EquipmentCatalogOption) {
    onBrandQueryChange("");
    onModelQueryChange("");
    setCatalogMessage(null);
    onChange({
      ...value,
      catalogBrandId: brand.id,
      brand: brand.name,
      ...(brand.id !== value.catalogBrandId
        ? { catalogModelId: "", model: "", modelNumber: "", capacity: "" }
        : {}),
    });
  }

  function selectModel(model: EquipmentCatalogOption) {
    onModelQueryChange("");
    setCatalogMessage(null);
    onChange({
      ...value,
      catalogModelId: model.id,
      model: model.name,
      ...(model.id !== value.catalogModelId
        ? { modelNumber: "", capacity: "" }
        : {}),
    });
  }

  function selectSavedEquipment(saved: SavedCatalogEquipment) {
    deviceCatalog.refresh();

    setCatalogMessage(
      saved.modelCreated
        ? "Equipo agregado al catálogo. Ya puedes buscarlo y seleccionarlo."
        : "Este equipo ya existe en el catálogo.",
    );

    setModalOpen(false);
  }

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex items-start gap-3">
          <div className="grid size-11 shrink-0 place-items-center rounded-xl bg-blue-50 text-blue-600">
            <Smartphone
              aria-hidden="true"
              className="size-6"
              strokeWidth={1.8}
            />
          </div>
          <div>
            <h2 className="text-xl font-semibold text-slate-950">
              Información del equipo
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              Busca la marca y el modelo del equipo en el catálogo.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setModalOpen(true)}
          className="rounded text-left text-sm font-semibold text-blue-700 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
        >
          ¿No encuentras tu equipo? Agrégalo al catálogo.
        </button>
      </header>
      {catalogMessage && (
        <p
          role="status"
          className="mt-5 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800"
        >
          {catalogMessage}
        </p>
      )}
      <div className="mt-7 grid gap-5 md:grid-cols-2 xl:grid-cols-3">
        <CatalogAutocomplete
          label="Marca"
          name="brand"
          value={selectedBrand}
          query={brandQuery}
          section={deviceCatalog.brands}
          placeholder="Escribe una marca…"
          hint="Escribe para buscar y selecciona una marca de la lista."
          emptyMessage="No se encontraron marcas. Puedes agregar tu equipo al catálogo."
          onSelect={selectBrand}
          onQueryChange={(query) => {
            onBrandQueryChange(query);
            onModelQueryChange("");
            setCatalogMessage(null);
            onChange({
              ...value,
              catalogBrandId: "",
              catalogModelId: "",
              brand: "",
              model: "",
              modelNumber: "",
              capacity: "",
            });
          }}
        />
        <CatalogAutocomplete
          label="Modelo"
          name="model"
          value={selectedModel}
          query={modelQuery}
          section={deviceCatalog.models}
          disabled={!selectedBrand}
          placeholder={
            selectedBrand
              ? "Escribe un modelo…"
              : "Primero selecciona una marca"
          }
          hint={
            selectedBrand
              ? "Busca y selecciona un modelo de esta marca."
              : "Selecciona primero una marca."
          }
          emptyMessage="No se encontraron modelos. Puedes agregar tu equipo al catálogo."
          onSelect={selectModel}
          onQueryChange={(query) => {
            onModelQueryChange(query);
            setCatalogMessage(null);
            onChange({
              ...value,
              catalogModelId: "",
              model: "",
              modelNumber: "",
              capacity: "",
            });
          }}
        />
        <TextField
          label="Número de modelo"
          name="modelNumber"
          value={value.modelNumber}
          placeholder="Ej. A2890"
          onChange={(next) => updateField("modelNumber", next)}
        />
        <TextField
          label="Capacidad"
          name="capacity"
          value={value.capacity}
          placeholder="Ej. 256 GB"
          maxLength={80}
          onChange={(next) => updateField("capacity", next)}
        />
        <TextField
          label="Color"
          name="color"
          value={value.color}
          placeholder="Ej. Negro"
          maxLength={80}
          onChange={(next) => updateField("color", next)}
        />
        <TextField
          label="IMEI"
          name="imei"
          value={value.imei}
          placeholder="15 dígitos"
          inputMode="numeric"
          maxLength={15}
          onChange={(next) =>
            updateField("imei", next.replace(/\D/g, "").slice(0, 15))
          }
        />
        <TextField
          label="Número de serie"
          name="serialNumber"
          value={value.serialNumber}
          placeholder="Número de serie del equipo"
          maxLength={150}
          className="md:col-span-2 xl:col-span-1"
          onChange={(next) => updateField("serialNumber", next)}
        />
      </div>
      {modalOpen && (
        <CreateCatalogEquipmentModal
          initialBrand={null}
          initialBrandName=""
          initialModelName=""
          onClose={closeModal}
          onSaved={selectSavedEquipment}
        />
      )}
    </section>
  );
}

function TextField({
  label,
  name,
  value,
  placeholder,
  inputMode = "text",
  maxLength = 120,
  className,
  onChange,
}: {
  label: string;
  name: string;
  value: string;
  placeholder: string;
  inputMode?: "text" | "numeric";
  maxLength?: number;
  className?: string;
  onChange: (value: string) => void;
}) {
  return (
    <label className={className}>
      <span className="text-sm font-semibold text-slate-700">{label}</span>
      <input
        type="text"
        name={name}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        inputMode={inputMode}
        maxLength={maxLength}
        autoComplete="off"
        placeholder={placeholder}
        className={`mt-2 ${CATALOG_INPUT_CLASS_NAME}`}
      />
    </label>
  );
}
