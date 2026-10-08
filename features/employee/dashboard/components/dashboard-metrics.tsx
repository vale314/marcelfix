import {
  CircleCheckBig,
  Clock3,
  PackageOpen,
  Wrench,
  type LucideIcon,
} from "lucide-react";

import type { EmployeeDashboardData } from "@/features/employee/dashboard/queries/get-employee-dashboard";

type DashboardMetricsProps = {
  metrics: EmployeeDashboardData["metrics"];
};

export function DashboardMetrics({ metrics }: DashboardMetricsProps) {
  const receivedDifference = getDifferenceInformation(
    metrics.receivedFromWorkshopDifference,
  );

  return (
    <section
      aria-label="Resumen de la sucursal"
      className="grid gap-4 md:grid-cols-2 xl:grid-cols-4"
    >
      <MetricCard
        icon={PackageOpen}
        iconClassName="bg-blue-50 text-blue-700"
        label="Recibidos del taller hoy"
        value={metrics.receivedFromWorkshopToday}
        description={receivedDifference.label}
        descriptionClassName={receivedDifference.className}
      />

      <MetricCard
        icon={Wrench}
        iconClassName="bg-slate-100 text-slate-700"
        label="En reparación"
        value={metrics.inRepair}
        description="Equipos actualmente en el taller"
      />

      <MetricCard
        icon={Clock3}
        iconClassName="bg-amber-50 text-amber-700"
        label="Esperando autorización"
        value={metrics.waitingForCustomer}
        description="Pendientes de respuesta del cliente"
      />

      <MetricCard
        icon={CircleCheckBig}
        iconClassName="bg-emerald-50 text-emerald-700"
        label="Listos para entregar"
        value={metrics.readyForDelivery}
        description="Disponibles en esta sucursal"
      />
    </section>
  );
}

type MetricCardProps = {
  icon: LucideIcon;
  iconClassName: string;
  label: string;
  value: number;
  description: string;
  descriptionClassName?: string;
};

function MetricCard({
  icon: Icon,
  iconClassName,
  label,
  value,
  description,
  descriptionClassName = "text-slate-500",
}: MetricCardProps) {
  return (
    <article className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <p className="text-sm font-medium text-slate-500">{label}</p>

          <p className="mt-3 text-3xl font-bold tracking-tight text-slate-950">
            {value.toLocaleString("es-MX")}
          </p>
        </div>

        <div
          className={`grid size-11 shrink-0 place-items-center rounded-xl ${iconClassName}`}
        >
          <Icon aria-hidden="true" className="size-5" strokeWidth={1.8} />
        </div>
      </div>

      <p className={`mt-4 text-xs font-medium ${descriptionClassName}`}>
        {description}
      </p>
    </article>
  );
}

function getDifferenceInformation(difference: number) {
  if (difference > 0) {
    return {
      label: `+${difference.toLocaleString("es-MX")} vs ayer`,
      className: "text-emerald-600",
    };
  }

  if (difference < 0) {
    return {
      label: `${difference.toLocaleString("es-MX")} vs ayer`,
      className: "text-amber-600",
    };
  }

  return {
    label: "Sin cambio vs ayer",
    className: "text-slate-500",
  };
}
