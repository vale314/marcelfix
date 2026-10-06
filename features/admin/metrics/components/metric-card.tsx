import type { LucideIcon } from "lucide-react";

type MetricCardTone = "blue" | "gray" | "orange" | "violet";

type MetricCardProps = {
  title: string;
  value: number;
  icon: LucideIcon;
  tone: MetricCardTone;
};

const toneClasses: Record<MetricCardTone, string> = {
  blue: "bg-blue-100 text-blue-700",
  gray: "bg-slate-100 text-slate-600",
  orange: "bg-orange-100 text-orange-700",
  violet: "bg-violet-100 text-violet-700",
};

const numberFormatter = new Intl.NumberFormat("es-MX");

export function MetricCard({
  title,
  value,
  icon: Icon,
  tone,
}: MetricCardProps) {
  return (
    <article className="min-h-32 rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="text-sm font-medium text-slate-500">{title}</p>

          <p className="mt-4 text-3xl font-bold tracking-tight text-slate-950">
            {numberFormatter.format(value)}
          </p>
        </div>

        <div
          className={[
            "grid size-9 shrink-0 place-items-center rounded-full",
            toneClasses[tone],
          ].join(" ")}
        >
          <Icon aria-hidden="true" className="size-4" strokeWidth={2} />
        </div>
      </div>
    </article>
  );
}
