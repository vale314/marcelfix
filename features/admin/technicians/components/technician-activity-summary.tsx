import {
  ClipboardCheck,
  FileText,
  PackageCheck,
  Wrench,
  type LucideIcon,
} from "lucide-react";

import type { TechnicianOverview } from "@/features/admin/technicians/queries/get-technician-overview";

type TechnicianActivitySummaryProps = {
  metrics: TechnicianOverview["metrics"];
};

type ActivityCard = {
  label: string;
  value: number;
  icon: LucideIcon;
  iconClassName: string;
  iconBackgroundClassName: string;
};

export function TechnicianActivitySummary({
  metrics,
}: TechnicianActivitySummaryProps) {
  const cards: ActivityCard[] = [
    {
      label: "Acciones realizadas",
      value: metrics.actions,
      icon: ClipboardCheck,
      iconClassName: "text-blue-700",
      iconBackgroundClassName: "bg-blue-50",
    },
    {
      label: "Equipos reparados",
      value: metrics.repairedDevices,
      icon: Wrench,
      iconClassName: "text-violet-700",
      iconBackgroundClassName: "bg-violet-50",
    },
    {
      label: "Cotizaciones realizadas",
      value: metrics.quotations,
      icon: FileText,
      iconClassName: "text-amber-700",
      iconBackgroundClassName: "bg-amber-50",
    },
    {
      label: "Equipos entregados",
      value: metrics.deliveredDevices,
      icon: PackageCheck,
      iconClassName: "text-emerald-700",
      iconBackgroundClassName: "bg-emerald-50",
    },
  ];

  return (
    <section
      aria-label="Resumen de actividad del técnico"
      className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4"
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
