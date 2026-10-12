"use client";

import {
  Check,
  ChevronDown,
  List,
  LoaderCircle,
  PenLine,
  Smartphone,
} from "lucide-react";
import { useEffect, useId, useRef, useState, type KeyboardEvent } from "react";

import type { EquipmentCatalog } from "@/features/employee/reception/hooks/use-equipment-catalog";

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

export type EquipmentEntryMode = "catalog" | "manual";
export type EquipmentDeviceCatalog = EquipmentCatalog;

type EquipmentInformationStepProps = {
  value: EquipmentInformation;
  onChange: (value: EquipmentInformation) => void;
  deviceCatalog?: EquipmentDeviceCatalog;
  mode?: EquipmentEntryMode;
  onModeChange?: (mode: EquipmentEntryMode) => void;
  brandQuery?: string;
  modelQuery?: string;
  onBrandQueryChange?: (query: string) => void;
  onModelQueryChange?: (query: string) => void;
};

const INPUT_CLASS_NAME =
  "h-11 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-950 outline-none transition placeholder:text-slate-400 focus:border-[var(--primary)] focus:ring-2 focus:ring-blue-100";

export function EquipmentInformationStep({
  value,
  onChange,
  deviceCatalog,
  mode,
  onModeChange,
  brandQuery = "",
  modelQuery = "",
  onBrandQueryChange,
  onModelQueryChange,
}: EquipmentInformationStepProps) {
  const [internalMode, setInternalMode] = useState<EquipmentEntryMode>(() =>
    value.brand || value.model ? "manual" : "catalog",
  );

  const currentMode = mode ?? internalMode;
  const isManual = currentMode === "manual";
  const brands = deviceCatalog?.brands;
  const models = deviceCatalog?.models;
  const retryAfterSeconds = deviceCatalog?.retryAfterSeconds ?? 0;

  const catalogAvailable = Boolean(
    deviceCatalog && onBrandQueryChange && onModelQueryChange,
  );

  function updateField<Field extends keyof EquipmentInformation>(
    field: Field,
    nextValue: EquipmentInformation[Field],
  ) {
    onChange({
      ...value,
      [field]: nextValue,
    });
  }

  function toggleEntryMode() {
    const nextMode = isManual ? "catalog" : "manual";

    if (nextMode === "manual") {
      onChange({
        ...value,
        brand: value.brand || brandQuery.trim(),
        model: value.model || modelQuery.trim(),
      });
    }

    onBrandQueryChange?.("");
    onModelQueryChange?.("");
    setInternalMode(nextMode);
    onModeChange?.(nextMode);
  }

  function changeBrandQuery(query: string) {
    onBrandQueryChange?.(query);
    onModelQueryChange?.("");

    if (value.brand || value.model) {
      onChange({
        ...value,
        brand: "",
        model: "",
        modelNumber: "",
        capacity: "",
      });
    }
  }

  function selectBrand(brand: string) {
    onBrandQueryChange?.("");
    onModelQueryChange?.("");

    if (brand !== value.brand) {
      onChange({
        ...value,
        brand,
        model: "",
        modelNumber: "",
        capacity: "",
      });
    }
  }

  function changeModelQuery(query: string) {
    onModelQueryChange?.(query);

    if (value.model) {
      onChange({
        ...value,
        model: "",
        modelNumber: "",
        capacity: "",
      });
    }
  }

  function selectModel(model: string) {
    if (model !== value.model) {
      onChange({
        ...value,
        model,
        modelNumber: "",
        capacity: "",
      });
    }
  }

  const brandHint = brands
    ? brands.page === 0
      ? "Escribe para buscar y selecciona una marca de la lista."
      : brands.hasNext
        ? `${brands.loadedCount} de ${brands.total} marcas cargadas. La lista aún está incompleta.`
        : `${brands.loadedCount} marcas disponibles. Selecciona una sugerencia.`
    : undefined;

  const modelHint = !value.brand
    ? "Selecciona primero una marca."
    : deviceCatalog?.modelSearchNeedsMoreCharacters
      ? "Escribe al menos 2 caracteres para buscar en todo el catálogo de esta marca."
      : "Busca por nombre y selecciona un modelo de las sugerencias.";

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
              {isManual
                ? "Captura los datos principales del equipo que entrega el cliente."
                : "Busca la marca y el modelo del equipo en el catálogo."}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={toggleEntryMode}
          className="inline-flex h-10 shrink-0 items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-3 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
        >
          {isManual ? (
            <List aria-hidden="true" className="size-4" strokeWidth={1.8} />
          ) : (
            <PenLine aria-hidden="true" className="size-4" strokeWidth={1.8} />
          )}

          {isManual ? "Usar catálogo" : "Agregar datos manuales"}
        </button>
      </header>

      {!isManual && !catalogAvailable && (
        <p
          role="status"
          className="mt-5 rounded-lg bg-slate-50 px-4 py-3 text-sm text-slate-600"
        >
          El catálogo no está disponible por el momento. Agrega los datos
          manualmente para continuar.
        </p>
      )}

      <div className="mt-7 grid gap-5 md:grid-cols-2 xl:grid-cols-3">
        {isManual ? (
          <TextField
            label="Marca"
            name="brand"
            value={value.brand}
            placeholder="Ej. Apple"
            required
            onChange={(nextValue) => updateField("brand", nextValue)}
          />
        ) : (
          <AutocompleteField
            label="Marca"
            name="brand"
            value={value.brand}
            query={brandQuery}
            options={brands?.options ?? []}
            placeholder="Escribe una marca…"
            disabled={!catalogAvailable}
            isLoading={brands?.isLoading ?? false}
            error={brands?.error ?? null}
            hint={brandHint}
            emptyMessage={
              brands?.hasNext
                ? "Sin coincidencias entre las marcas cargadas. Faltan páginas por cargar."
                : "No se encontraron marcas. Puedes agregar los datos manualmente."
            }
            retryAfterSeconds={retryAfterSeconds}
            onRetry={brands?.retry}
            onQueryChange={changeBrandQuery}
            onSelect={selectBrand}
          />
        )}

        {isManual ? (
          <TextField
            label="Modelo"
            name="model"
            value={value.model}
            placeholder="Ej. iPhone 14 Pro"
            required
            onChange={(nextValue) => updateField("model", nextValue)}
          />
        ) : (
          <AutocompleteField
            label="Modelo"
            name="model"
            value={value.model}
            query={modelQuery}
            options={models?.options ?? []}
            placeholder={
              value.brand
                ? "Escribe un modelo…"
                : "Primero selecciona una marca"
            }
            disabled={!catalogAvailable || !value.brand}
            isLoading={models?.isLoading ?? false}
            error={models?.error ?? null}
            hint={modelHint}
            emptyMessage={
              deviceCatalog?.modelSearchNeedsMoreCharacters
                ? "Escribe al menos 2 caracteres para buscar."
                : "No se encontraron modelos. Puedes agregar los datos manualmente."
            }
            hasMore={models?.hasNext ?? false}
            retryAfterSeconds={retryAfterSeconds}
            onLoadMore={models?.loadMore}
            onRetry={models?.retry}
            onQueryChange={changeModelQuery}
            onSelect={selectModel}
          />
        )}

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

type AutocompleteFieldProps = {
  label: string;
  name: string;
  value: string;
  query: string;
  options: readonly string[];
  placeholder: string;
  disabled: boolean;
  isLoading: boolean;
  error: string | null;
  hint?: string;
  emptyMessage: string;
  hasMore?: boolean;
  retryAfterSeconds: number;
  onLoadMore?: () => void;
  onRetry?: () => void;
  onQueryChange: (query: string) => void;
  onSelect: (value: string) => void;
};

function AutocompleteField({
  label,
  name,
  value,
  query,
  options,
  placeholder,
  disabled,
  isLoading,
  error,
  hint,
  emptyMessage,
  hasMore = false,
  retryAfterSeconds,
  onLoadMore,
  onRetry,
  onQueryChange,
  onSelect,
}: AutocompleteFieldProps) {
  const id = useId();
  const listId = `${id}-options`;
  const hintId = `${id}-hint`;
  const errorId = `${id}-error`;

  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLUListElement>(null);

  const [isOpen, setIsOpen] = useState(false);

  const [activeChoice, setActiveChoice] = useState<{
    text: string;
    option: string;
  } | null>(null);

  const inputText = value || query;
  const expanded = isOpen && !disabled;

  const activeIndex =
    activeChoice && activeChoice.text === inputText
      ? options.indexOf(activeChoice.option)
      : -1;

  const descriptionIds =
    [hint ? hintId : null, error ? errorId : null].filter(Boolean).join(" ") ||
    undefined;

  useEffect(() => {
    if (expanded && activeIndex >= 0) {
      listRef.current?.children
        .item(activeIndex)
        ?.scrollIntoView({ block: "nearest" });
    }
  }, [expanded, activeIndex]);

  function chooseOption(option: string) {
    onSelect(option);
    inputRef.current?.focus();
    setIsOpen(false);
    setActiveChoice(null);
  }

  function handleKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (
      event.nativeEvent.isComposing ||
      event.altKey ||
      event.ctrlKey ||
      event.metaKey ||
      event.shiftKey
    ) {
      return;
    }

    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      setIsOpen(true);

      if (options.length > 0) {
        const nextIndex =
          event.key === "ArrowDown"
            ? Math.min(activeIndex + 1, options.length - 1)
            : activeIndex < 0
              ? options.length - 1
              : Math.max(0, activeIndex - 1);

        const option = options[nextIndex];

        if (option !== undefined) {
          setActiveChoice({
            text: inputText,
            option,
          });
        }
      }
    } else if (event.key === "Enter" && expanded) {
      event.preventDefault();

      const option =
        activeIndex >= 0
          ? options[activeIndex]
          : options.length === 1
            ? options[0]
            : undefined;

      if (option !== undefined) {
        chooseOption(option);
      }
    } else if (event.key === "Escape" && expanded) {
      event.preventDefault();
      event.stopPropagation();
      setIsOpen(false);
      setActiveChoice(null);
    }
  }

  return (
    <div
      className="min-w-0"
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) {
          setIsOpen(false);
          setActiveChoice(null);
        }
      }}
    >
      <label htmlFor={id} className="text-sm font-semibold text-slate-700">
        {label}

        <span aria-hidden="true" className="ml-1 text-red-500">
          *
        </span>
      </label>

      <div className="relative mt-2">
        <input
          ref={inputRef}
          id={id}
          type="text"
          name={name}
          role="combobox"
          aria-autocomplete="list"
          aria-haspopup="listbox"
          aria-expanded={expanded}
          aria-controls={listId}
          aria-activedescendant={
            expanded && activeIndex >= 0
              ? `${listId}-${activeIndex}`
              : undefined
          }
          aria-describedby={descriptionIds}
          aria-required="true"
          value={inputText}
          disabled={disabled}
          required
          maxLength={120}
          autoComplete="off"
          spellCheck={false}
          placeholder={placeholder}
          onFocus={() => setIsOpen(true)}
          onClick={() => setIsOpen(true)}
          onKeyDown={handleKeyDown}
          onChange={(event) => {
            onQueryChange(event.target.value);
            setIsOpen(true);
            setActiveChoice(null);
          }}
          className={`${INPUT_CLASS_NAME} pr-10 disabled:cursor-not-allowed disabled:bg-slate-50 disabled:text-slate-400`}
        />

        {isLoading ? (
          <LoaderCircle
            aria-hidden="true"
            className="pointer-events-none absolute right-3 top-3.5 size-4 animate-spin text-blue-600"
          />
        ) : (
          <ChevronDown
            aria-hidden="true"
            className="pointer-events-none absolute right-3 top-3.5 size-4 text-slate-400"
          />
        )}

        {expanded && (
          <div className="absolute inset-x-0 top-full z-30 mt-2 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-lg">
            <ul
              ref={listRef}
              id={listId}
              role="listbox"
              aria-label={label}
              className="max-h-60 overflow-y-auto py-1"
            >
              {options.map((option, index) => (
                <li
                  key={option}
                  id={`${listId}-${index}`}
                  role="option"
                  tabIndex={-1}
                  aria-selected={
                    index === activeIndex ||
                    (activeIndex < 0 && option === value)
                  }
                  onMouseDown={(event) => event.preventDefault()}
                  onMouseEnter={() =>
                    setActiveChoice({
                      text: inputText,
                      option,
                    })
                  }
                  onClick={() => chooseOption(option)}
                  onKeyDown={(event) => {
                    if (event.key === "Enter" || event.key === " ") {
                      event.preventDefault();
                      chooseOption(option);
                    }
                  }}
                  className={`flex cursor-pointer items-center justify-between gap-3 px-3 py-2.5 text-sm ${
                    index === activeIndex
                      ? "bg-blue-50 text-blue-700"
                      : "text-slate-700 hover:bg-slate-50"
                  }`}
                >
                  <span className="min-w-0 break-words">{option}</span>

                  {option === value && (
                    <Check
                      aria-hidden="true"
                      className="size-4 shrink-0 text-blue-600"
                    />
                  )}
                </li>
              ))}
            </ul>

            {options.length === 0 && (
              <p role="status" className="px-3 py-3 text-sm text-slate-500">
                {isLoading
                  ? "Buscando opciones…"
                  : error
                    ? "No fue posible completar la consulta."
                    : emptyMessage}
              </p>
            )}

            {hasMore && onLoadMore && !error && (
              <div className="border-t border-slate-100 p-2">
                <button
                  type="button"
                  onClick={onLoadMore}
                  disabled={isLoading || retryAfterSeconds > 0}
                  className="h-9 w-full rounded-lg text-sm font-semibold text-blue-700 transition hover:bg-blue-50 disabled:cursor-not-allowed disabled:text-slate-400"
                >
                  {isLoading
                    ? "Cargando…"
                    : retryAfterSeconds > 0
                      ? `Disponible en ${retryAfterSeconds} s`
                      : "Cargar más modelos"}
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      {hint && (
        <p id={hintId} className="mt-2 text-xs leading-5 text-slate-500">
          {hint}
        </p>
      )}

      {error && (
        <div className="mt-2">
          <p
            id={errorId}
            role="alert"
            className="text-xs leading-5 text-amber-700"
          >
            {error}
          </p>

          {onRetry && (
            <button
              type="button"
              onClick={onRetry}
              disabled={isLoading || retryAfterSeconds > 0}
              className="mt-1 text-xs font-semibold text-blue-700 hover:underline disabled:cursor-not-allowed disabled:text-slate-400 disabled:no-underline"
            >
              {retryAfterSeconds > 0
                ? `Reintentar en ${retryAfterSeconds} s`
                : "Reintentar consulta"}
            </button>
          )}
        </div>
      )}
    </div>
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

        {required && (
          <span aria-hidden="true" className="ml-1 text-red-500">
            *
          </span>
        )}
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
        className={`mt-2 ${INPUT_CLASS_NAME}`}
      />
    </label>
  );
}
