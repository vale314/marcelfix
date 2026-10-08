"use client";

import { FileText } from "lucide-react";

import { RepairSelectionStep } from "@/features/employee/reception/components/repair-selection-step";

type RepairTypeOption = {
  id: string;
  name: string;
};

type RepairCategoryOption = {
  id: string;
  name: string;
  repairTypes: RepairTypeOption[];
};

export type ReceptionRepairDraft = {
  repairTypeId: string;
  problemDescription: string;
};

type RepairInformationStepProps = {
  catalog: RepairCategoryOption[];
  generalDescription: string;
  value: ReceptionRepairDraft[];
  onGeneralDescriptionChange: (value: string) => void;
  onChange: (value: ReceptionRepairDraft[]) => void;
};

export function RepairInformationStep({
  catalog,
  generalDescription,
  value,
  onGeneralDescriptionChange,
  onChange,
}: RepairInformationStepProps) {
  const selectedRepairTypeIds = value.map((repair) => repair.repairTypeId);

  const repairTypeInformation = new Map(
    catalog.flatMap((category) =>
      category.repairTypes.map((repairType) => [
        repairType.id,
        {
          categoryName: category.name,
          repairTypeName: repairType.name,
        },
      ]),
    ),
  );

  function handleSelectionChange(nextRepairTypeIds: string[]) {
    const currentRepairs = new Map(
      value.map((repair) => [repair.repairTypeId, repair]),
    );

    const nextRepairs = nextRepairTypeIds.map(
      (repairTypeId): ReceptionRepairDraft =>
        currentRepairs.get(repairTypeId) ?? {
          repairTypeId,
          problemDescription: "",
        },
    );

    onChange(nextRepairs);
  }

  function updateProblemDescription(
    repairTypeId: string,
    problemDescription: string,
  ) {
    onChange(
      value.map((repair) =>
        repair.repairTypeId === repairTypeId
          ? {
              ...repair,
              problemDescription,
            }
          : repair,
      ),
    );
  }

  return (
    <div className="space-y-6">
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <header className="flex items-start gap-3">
          <div className="grid size-11 shrink-0 place-items-center rounded-xl bg-blue-50 text-blue-600">
            <FileText aria-hidden="true" className="size-6" strokeWidth={1.8} />
          </div>

          <div>
            <h2 className="text-xl font-semibold text-slate-950">
              Descripción general del problema
            </h2>

            <p className="mt-1 text-sm text-slate-500">
              Describe brevemente qué le ocurre al equipo y qué reportó el
              cliente.
            </p>
          </div>
        </header>

        <label htmlFor="general-problem-description" className="mt-6 block">
          <span className="text-sm font-semibold text-slate-700">
            Problema reportado
            <span className="ml-1 text-red-500">*</span>
          </span>

          <textarea
            id="general-problem-description"
            name="generalDescription"
            value={generalDescription}
            onChange={(event) => onGeneralDescriptionChange(event.target.value)}
            required
            rows={4}
            maxLength={1_000}
            placeholder="Describe brevemente qué le ocurre al equipo y qué reportó el cliente."
            className="mt-2 w-full resize-none rounded-lg border border-slate-300 bg-white px-3 py-3 text-sm text-slate-950 outline-none transition placeholder:text-slate-400 focus:border-[var(--primary)] focus:ring-2 focus:ring-blue-100"
          />

          <span className="mt-1 block text-right text-xs text-slate-400">
            {generalDescription.length}/1000
          </span>
        </label>
      </section>

      <RepairSelectionStep
        catalog={catalog}
        selectedRepairTypeIds={selectedRepairTypeIds}
        onChange={handleSelectionChange}
      />

      {value.length > 0 && (
        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <header className="flex items-start gap-3">
            <div className="grid size-11 shrink-0 place-items-center rounded-xl bg-blue-50 text-blue-600">
              <FileText
                aria-hidden="true"
                className="size-6"
                strokeWidth={1.8}
              />
            </div>

            <div>
              <h2 className="text-xl font-semibold text-slate-950">
                Detalles de las reparaciones
              </h2>

              <p className="mt-1 text-sm text-slate-500">
                Describe por separado el problema correspondiente a cada
                reparación seleccionada.
              </p>
            </div>
          </header>

          <div className="mt-6 space-y-4">
            {value.map((repair, index) => {
              const repairInformation = repairTypeInformation.get(
                repair.repairTypeId,
              );

              const descriptionId = `repair-description-${repair.repairTypeId}`;

              return (
                <article
                  key={repair.repairTypeId}
                  className="rounded-xl border border-slate-200 bg-slate-50 p-5"
                >
                  <div className="flex items-start justify-between gap-4">
                    <div>
                      <p className="text-xs font-semibold uppercase tracking-wide text-blue-600">
                        Reparación {String(index + 1).padStart(2, "0")}
                      </p>

                      <h3 className="mt-1 font-semibold text-slate-950">
                        {repairInformation?.repairTypeName ??
                          "Reparación seleccionada"}
                      </h3>

                      <p className="mt-1 text-sm text-slate-500">
                        Categoría:{" "}
                        {repairInformation?.categoryName ?? "Sin categoría"}
                      </p>
                    </div>

                    <span className="rounded-full bg-amber-100 px-3 py-1 text-xs font-semibold text-amber-700">
                      Pendiente de cotización
                    </span>
                  </div>

                  <label htmlFor={descriptionId} className="mt-5 block">
                    <span className="text-sm font-semibold text-slate-700">
                      Descripción del problema
                      <span className="ml-1 text-red-500">*</span>
                    </span>

                    <textarea
                      id={descriptionId}
                      value={repair.problemDescription}
                      onChange={(event) =>
                        updateProblemDescription(
                          repair.repairTypeId,
                          event.target.value,
                        )
                      }
                      required
                      rows={3}
                      maxLength={1_000}
                      placeholder="Describe los síntomas, daños o detalles específicos para que el técnico pueda cotizar esta reparación."
                      className="mt-2 w-full resize-none rounded-lg border border-slate-300 bg-white px-3 py-3 text-sm text-slate-950 outline-none transition placeholder:text-slate-400 focus:border-[var(--primary)] focus:ring-2 focus:ring-blue-100"
                    />

                    <span className="mt-1 block text-right text-xs text-slate-400">
                      {repair.problemDescription.length}/1000
                    </span>
                  </label>
                </article>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
}
