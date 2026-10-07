import { CalendarDays, Clock3, KeyRound, UserRound } from "lucide-react";
import type { ReactNode } from "react";

import type { TechnicianOverview } from "@/features/admin/technicians/queries/get-technician-overview";
import { AccessCodeDisplay } from "@/features/admin/access-codes/components/access-code-display";

type TechnicianInformationCardProps = {
  technician: TechnicianOverview;
  changeNipControl?: ReactNode;
};

const dateFormatter = new Intl.DateTimeFormat("es-MX", {
  dateStyle: "long",
  timeZone: "America/Mexico_City",
});

const dateTimeFormatter = new Intl.DateTimeFormat("es-MX", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "America/Mexico_City",
});

export function TechnicianInformationCard({
  technician,
  changeNipControl,
}: TechnicianInformationCardProps) {
  return (
    <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
      <h2 className="text-lg font-semibold text-slate-950">
        Información del técnico
      </h2>

      <div className="mt-6 grid gap-6 sm:grid-cols-2 xl:grid-cols-4">
        <InformationItem
          icon={UserRound}
          label="Nombre completo"
          value={technician.name}
        />

        <div>
          <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
            Estado
          </p>

          <span
            className={`mt-2 inline-flex rounded-full px-3 py-1 text-xs font-semibold ${
              technician.isActive
                ? "bg-emerald-50 text-emerald-700"
                : "bg-slate-100 text-slate-600"
            }`}
          >
            {technician.isActive ? "Activo" : "Inactivo"}
          </span>
        </div>

        <InformationItem
          icon={CalendarDays}
          label="Fecha de registro"
          value={dateFormatter.format(new Date(technician.createdAt))}
        />

        <InformationItem
          icon={Clock3}
          label="Última actividad"
          value={
            technician.lastActivityAt
              ? dateTimeFormatter.format(new Date(technician.lastActivityAt))
              : "Sin actividad registrada"
          }
        />
      </div>

      <div className="mt-6 border-t border-slate-200 pt-5">
        <div className="flex items-center gap-3">
          <KeyRound className="size-5 text-slate-400" strokeWidth={1.8} />

          <div>
            <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
              NIP
            </p>

            <div className="mt-1 flex items-center gap-3">
              <AccessCodeDisplay scope="technician" entityId={technician.id} />

              {changeNipControl}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

type InformationItemProps = {
  icon: typeof UserRound;
  label: string;
  value: string;
};

function InformationItem({ icon: Icon, label, value }: InformationItemProps) {
  return (
    <div className="flex gap-3">
      <Icon
        aria-hidden="true"
        className="mt-0.5 size-5 shrink-0 text-slate-400"
        strokeWidth={1.8}
      />

      <div>
        <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
          {label}
        </p>

        <p className="mt-1 text-sm font-semibold text-slate-950">{value}</p>
      </div>
    </div>
  );
}
