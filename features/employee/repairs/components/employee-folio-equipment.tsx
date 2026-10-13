import type { EmployeeFolioEquipment } from "@/features/employee/repairs/lib/folio-summary";

type EmployeeFolioEquipmentProps = {
  folio: string;
  equipment: EmployeeFolioEquipment;
};

export function EmployeeFolioEquipmentView({
  folio,
  equipment,
}: EmployeeFolioEquipmentProps) {
  const fields = [
    { label: "Marca", value: equipment.brand },
    { label: "Modelo", value: equipment.model },
    { label: "Número de modelo", value: equipment.modelNumber },
    { label: "Color", value: equipment.color },
    { label: "Capacidad", value: equipment.capacity },
    { label: "IMEI", value: equipment.imei },
    { label: "Número de serie", value: equipment.serialNumber },
  ];

  return (
    <div className="space-y-5">
      <header>
        <h2 className="text-lg font-semibold text-slate-950">Equipo</h2>

        <p className="mt-1 text-sm text-slate-500">
          Datos originales registrados durante la recepción.
        </p>
      </header>

      <section
        aria-labelledby="equipment-main-information"
        className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm"
      >
        <h3
          id="equipment-main-information"
          className="border-b border-slate-100 pb-3 text-sm font-semibold text-slate-950"
        >
          Información principal
        </h3>

        <dl className="mt-2 divide-y divide-slate-100">
          {fields.map((field) => (
            <div
              key={field.label}
              className="grid gap-1 py-3 sm:grid-cols-[180px_minmax(0,1fr)] sm:gap-6"
            >
              <dt className="text-sm text-slate-500">{field.label}</dt>

              <dd className="min-w-0 break-words text-sm font-medium text-slate-900 sm:text-right">
                {field.value?.trim() ? field.value : "No indicado"}
              </dd>
            </div>
          ))}
        </dl>
      </section>

      <section
        aria-labelledby="equipment-record-identification"
        className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm"
      >
        <h3
          id="equipment-record-identification"
          className="border-b border-slate-100 pb-3 text-sm font-semibold text-slate-950"
        >
          Identificación del registro
        </h3>

        <dl className="mt-4">
          <div className="grid gap-1 sm:grid-cols-[180px_minmax(0,1fr)] sm:gap-6">
            <dt className="text-sm text-slate-500">Folio principal</dt>

            <dd className="break-words font-mono text-sm font-semibold text-slate-900 sm:text-right">
              {folio}
            </dd>
          </div>
        </dl>
      </section>

      <section
        aria-labelledby="equipment-reception-description"
        className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm"
      >
        <h3
          id="equipment-reception-description"
          className="border-b border-slate-100 pb-3 text-sm font-semibold text-slate-950"
        >
          Descripción general de recepción
        </h3>

        <p className="mt-4 whitespace-pre-wrap break-words text-sm leading-6 text-slate-700">
          {equipment.description.trim() ? equipment.description : "No indicada"}
        </p>
      </section>

      <p className="text-xs leading-5 text-slate-500">
        Esta información corresponde a los datos registrados al recibir el
        equipo y se conserva como información original de la recepción.
      </p>
    </div>
  );
}
