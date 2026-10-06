import {
  ClipboardCheck,
  Files,
  PackageCheck,
  PackagePlus,
  Truck,
  type LucideIcon,
} from "lucide-react";

import type { EmployeeOverview } from "@/features/admin/employees/queries/get-employee-overview";

type EmployeeActivitySummaryProps = {
  metrics: EmployeeOverview["metrics"];
};

type ActivityCard = {
  label: string;
  value: number;
  icon: LucideIcon;
  iconClassName: string;
  iconBackgroundClassName: string;
};

export function EmployeeActivitySummary({
  metrics,
}: EmployeeActivitySummaryProps) {
  const cards: ActivityCard[] = [
    {
      label: "Acciones",
      value: metrics.actions,
      icon: ClipboardCheck,
      iconClassName: "text-blue-700",
      iconBackgroundClassName: "bg-blue-50",
    },
    {
      label: "Folios trabajados",
      value: metrics.foliosWorked,
      icon: Files,
      iconClassName: "text-violet-700",
      iconBackgroundClassName: "bg-violet-50",
    },
    {
      label: "Recepciones",
      value: metrics.receptions,
      icon: PackagePlus,
      iconClassName: "text-amber-700",
      iconBackgroundClassName: "bg-amber-50",
    },
    {
      label: "Entregas",
      value: metrics.deliveries,
      icon: PackageCheck,
      iconClassName: "text-emerald-700",
      iconBackgroundClassName: "bg-emerald-50",
    },
    {
      label: "Traslados",
      value: metrics.transfers,
      icon: Truck,
      iconClassName: "text-slate-700",
      iconBackgroundClassName: "bg-slate-100",
    },
  ];

  return (
    <section
      aria-label="Resumen de actividad del empleado"
      className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5"
    >
      {cards.map((card) => (
        <ActivityMetricCard key={card.label} {...card} />
      ))}
    </section>
  );
}

function ActivityMetricCard({
  label,
  value,
  icon: Icon,
  iconClassName,
  iconBackgroundClassName,
}: ActivityCard) {
  return (
    <article className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
      <div
        className={`grid size-10 place-items-center rounded-lg ${iconBackgroundClassName}`}
      >
        <Icon
          aria-hidden="true"
          className={`size-5 ${iconClassName}`}
          strokeWidth={1.8}
        />
      </div>

      <p className="mt-5 text-3xl font-bold tracking-tight text-slate-950">
        {value.toLocaleString("es-MX")}
      </p>

      <p className="mt-1 text-sm font-medium text-slate-500">{label}</p>
    </article>
  );
}
