import { Info } from "lucide-react";

const criteria = [
  {
    title: "Equipos reparados por marca",
    description:
      "Folios únicos con al menos una reparación finalizada durante el periodo. La fecha es la de finalización; sucursal y empleado corresponden a la recepción del equipo. Se agrupan por la marca guardada en el folio.",
  },
  {
    title: "Acciones realizadas",
    description:
      "Cantidad de registros de auditoría generados durante el periodo seleccionado.",
  },
  {
    title: "Folios trabajados",
    description:
      "Cantidad de folios únicos que tuvieron al menos una acción registrada durante el periodo.",
  },
  {
    title: "Folios dados de alta",
    description:
      "Cantidad de equipos recibidos y registrados dentro del sistema durante el periodo.",
  },
  {
    title: "Equipos entregados",
    description:
      "Cantidad de folios cuya entrega al cliente quedó registrada durante el periodo.",
  },
  {
    title: "Empleados con actividad",
    description:
      "Cantidad de empleados distintos que generaron al menos una acción de auditoría.",
  },
  {
    title: "Sucursales con actividad",
    description:
      "Cantidad de sucursales distintas donde se generó al menos una acción de auditoría.",
  },
];

export function MetricsCriteria() {
  return (
    <section className="rounded-xl border border-slate-200 bg-slate-100/70 p-5">
      <header className="flex items-center gap-2">
        <Info
          aria-hidden="true"
          className="size-5 text-slate-700"
          strokeWidth={2}
        />

        <h2 className="font-semibold text-slate-900">
          Criterios de interpretación
        </h2>
      </header>

      <dl className="mt-5 grid gap-x-8 gap-y-5 md:grid-cols-2">
        {criteria.map((criterion) => (
          <div key={criterion.title}>
            <dt className="text-sm font-semibold text-slate-800">
              {criterion.title}
            </dt>

            <dd className="mt-1 text-sm leading-6 text-slate-500">
              {criterion.description}
            </dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
