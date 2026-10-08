"use client";

import {
  BatteryMedium,
  Camera,
  Check,
  Download,
  Ellipsis,
  MousePointerClick,
  PlugZap,
  Smartphone,
  Volume2,
  Wrench,
  type LucideIcon,
} from "lucide-react";
import { useState } from "react";

type RepairTypeOption = {
  id: string;
  name: string;
};

type RepairCategoryOption = {
  id: string;
  name: string;
  repairTypes: RepairTypeOption[];
};

type RepairSelectionStepProps = {
  catalog: RepairCategoryOption[];
  selectedRepairTypeIds: string[];
  onChange: (repairTypeIds: string[]) => void;
};

const categoryIcons: Record<string, LucideIcon> = {
  Pantalla: Smartphone,
  Batería: BatteryMedium,
  Carga: PlugZap,
  Cámaras: Camera,
  Audio: Volume2,
  Botones: MousePointerClick,
  Software: Download,
  Otros: Ellipsis,
};

export function RepairSelectionStep({
  catalog,
  selectedRepairTypeIds,
  onChange,
}: RepairSelectionStepProps) {
  const [activeCategoryId, setActiveCategoryId] = useState<string | null>(
    () => {
      const selectedCategory = catalog.find((category) =>
        category.repairTypes.some((repairType) =>
          selectedRepairTypeIds.includes(repairType.id),
        ),
      );

      return selectedCategory?.id ?? catalog[0]?.id ?? null;
    },
  );

  const selectedIds = new Set(selectedRepairTypeIds);

  const activeCategory =
    catalog.find((category) => category.id === activeCategoryId) ?? null;

  function toggleRepairType(repairTypeId: string) {
    const nextSelectedIds = new Set(selectedRepairTypeIds);

    if (nextSelectedIds.has(repairTypeId)) {
      nextSelectedIds.delete(repairTypeId);
    } else {
      nextSelectedIds.add(repairTypeId);
    }

    const orderedRepairTypeIds = catalog
      .flatMap((category) => category.repairTypes)
      .filter((repairType) => nextSelectedIds.has(repairType.id))
      .map((repairType) => repairType.id);

    onChange(orderedRepairTypeIds);
  }

  if (catalog.length === 0) {
    return (
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <p className="text-sm text-slate-500">
          No hay categorías de reparación disponibles.
        </p>
      </section>
    );
  }

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
      <header>
        <h2 className="text-xl font-semibold text-slate-950">
          Selecciona las reparaciones
        </h2>

        <p className="mt-2 text-sm text-slate-500">
          Selecciona las categorías principales del problema.
        </p>
      </header>

      <div className="mt-7 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {catalog.map((category) => {
          const Icon = categoryIcons[category.name] ?? Wrench;

          const isActive = category.id === activeCategoryId;

          const hasSelectedRepairTypes = category.repairTypes.some(
            (repairType) => selectedIds.has(repairType.id),
          );

          return (
            <button
              key={category.id}
              type="button"
              onClick={() => setActiveCategoryId(category.id)}
              aria-pressed={isActive}
              aria-controls="active-repair-category-options"
              disabled={category.repairTypes.length === 0}
              className={`relative flex h-28 flex-col items-center justify-center gap-3 rounded-xl border-2 px-4 text-center transition ${
                isActive || hasSelectedRepairTypes
                  ? "border-blue-600 bg-blue-50/70 text-blue-600"
                  : "border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:bg-slate-50"
              } disabled:cursor-not-allowed disabled:opacity-50`}
            >
              {hasSelectedRepairTypes && (
                <span className="absolute right-3 top-3 grid size-6 place-items-center rounded-full bg-blue-600 text-white">
                  <Check
                    aria-hidden="true"
                    className="size-4"
                    strokeWidth={3}
                  />
                </span>
              )}

              <Icon aria-hidden="true" className="size-7" strokeWidth={1.8} />

              <span className="text-base font-semibold">{category.name}</span>
            </button>
          );
        })}
      </div>

      {activeCategory && (
        <div
          id="active-repair-category-options"
          className="mt-8 rounded-xl border border-slate-200 bg-slate-50 p-5"
        >
          <div className="flex items-center gap-2">
            {(() => {
              const ActiveCategoryIcon =
                categoryIcons[activeCategory.name] ?? Wrench;

              return (
                <ActiveCategoryIcon
                  aria-hidden="true"
                  className="size-5 text-blue-600"
                  strokeWidth={1.9}
                />
              );
            })()}

            <h3 className="font-semibold text-slate-950">
              Subopciones de {activeCategory.name}
            </h3>
          </div>

          <div className="mt-4 flex flex-wrap gap-3">
            {activeCategory.repairTypes.map((repairType) => {
              const isSelected = selectedIds.has(repairType.id);

              return (
                <label
                  key={repairType.id}
                  className={`inline-flex cursor-pointer items-center gap-2 rounded-full border px-4 py-2 text-sm transition ${
                    isSelected
                      ? "border-blue-600 bg-white font-medium text-slate-950 shadow-sm"
                      : "border-slate-200 bg-white text-slate-600 hover:border-slate-300"
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={isSelected}
                    onChange={() => toggleRepairType(repairType.id)}
                    className="sr-only"
                  />

                  <span
                    aria-hidden="true"
                    className={`grid size-5 place-items-center rounded border transition ${
                      isSelected
                        ? "border-blue-600 bg-blue-600 text-white"
                        : "border-slate-300 bg-white"
                    }`}
                  >
                    {isSelected && (
                      <Check className="size-3.5" strokeWidth={3} />
                    )}
                  </span>

                  {repairType.name}
                </label>
              );
            })}
          </div>
        </div>
      )}
    </section>
  );
}
