"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  ClipboardCheck,
  Download,
  House,
  MapPin,
  PackageCheck,
  Wrench,
} from "lucide-react";

import { MarcelFixLogo } from "@/components/brand/marcel-fix-logo";

const navigationItems = [
  {
    label: "Inicio",
    href: "/tecnico",
    icon: House,
  },
  {
    label: "Equipos",
    href: "/tecnico/equipos",
    icon: Wrench,
  },
  {
    label: "Solicitudes de cotización",
    href: "/tecnico/cotizaciones",
    icon: ClipboardCheck,
  },
  {
    label: "Próximos",
    href: "/tecnico/proximos",
    icon: Download,
  },
  {
    label: "Recibir equipo",
    href: "/tecnico/recibir-equipo",
    icon: Download,
  },
  {
    label: "Entregas",
    href: "/tecnico/entregas",
    icon: PackageCheck,
  },
];

const navigationItemClassName =
  "flex min-h-11 w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2";

type TechnicianNavigationProps = {
  onNavigate?: () => void;
};

export function TechnicianNavigation({
  onNavigate,
}: TechnicianNavigationProps = {}) {
  const pathname = usePathname() ?? "";

  return (
    <nav aria-label="Navegación del taller" className="space-y-1 px-4">
      {navigationItems.map((item) => {
        const Icon = item.icon;

        if (!item.href) {
          return (
            <button
              key={item.label}
              type="button"
              disabled
              className={`${navigationItemClassName} cursor-not-allowed text-slate-400`}
            >
              <Icon aria-hidden="true" className="size-5 shrink-0" />
              <span>{item.label}</span>
            </button>
          );
        }

        const isActive =
          item.href === "/tecnico"
            ? pathname === item.href
            : pathname === item.href || pathname.startsWith(`${item.href}/`);

        return (
          <Link
            key={item.label}
            href={item.href}
            onClick={onNavigate}
            aria-current={isActive ? "page" : undefined}
            className={[
              navigationItemClassName,
              isActive
                ? "!bg-primary !text-primary-foreground"
                : "text-slate-600 hover:bg-slate-100 hover:text-slate-900",
            ].join(" ")}
          >
            <Icon aria-hidden="true" className="size-5 shrink-0" />
            <span>{item.label}</span>
          </Link>
        );
      })}
    </nav>
  );
}

export function TechnicianSidebar() {
  return (
    <aside className="fixed inset-y-0 left-0 z-40 hidden w-64 flex-col border-r border-slate-200 bg-white lg:flex">
      <div className="px-5 py-5">
        <Link
          href="/tecnico"
          aria-label="Ir al inicio del taller"
          className="block rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
        >
          <MarcelFixLogo />
        </Link>
      </div>

      <div className="flex-1 overflow-y-auto py-2">
        <TechnicianNavigation />
      </div>

      <div className="mx-4 border-t border-slate-200 px-2 py-5">
        <div className="flex items-center gap-3 text-sm text-slate-500">
          <MapPin aria-hidden="true" className="size-5 shrink-0" />
          <span>Taller Principal</span>
        </div>
      </div>
    </aside>
  );
}
