"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BarChart3,
  Building2,
  ClipboardCheck,
  MapPin,
  MonitorSmartphone,
  Tags,
  Calculator,
  UserRound,
  Users,
  Wrench,
} from "lucide-react";

import { MarcelFixLogo } from "@/components/brand/marcel-fix-logo";

const navigationItems = [
  {
    label: "Métricas",
    href: "/admin",
    icon: BarChart3,
  },
  {
    label: "Empleados",
    href: "/admin/empleados",
    icon: Users,
  },
  {
    label: "Técnicos",
    href: "/admin/tecnicos",
    icon: Wrench,
  },
  {
    label: "Equipos / Reparaciones",
    href: "/admin/equipos",
    icon: MonitorSmartphone,
  },
  {
    label: "Marcas y modelos",
    href: "/admin/marcas-modelos",
    icon: Tags,
  },
  {
    label: "Ganancias",
    href: "/admin/ganancias",
    icon: Calculator,
  },
  {
    label: "Sucursales",
    href: "/admin/sucursales",
    icon: Building2,
  },
  {
    label: "Auditorías",
    href: "/admin/auditorias",
    icon: ClipboardCheck,
  },
  {
    label: "Mi perfil",
    href: "/admin/perfil",
    icon: UserRound,
  },
];

export function AdminSidebar() {
  const pathname = usePathname();

  return (
    <aside className="fixed inset-y-0 left-0 z-40 hidden w-64 flex-col border-r border-slate-200 bg-white lg:flex">
      <div className="flex h-16 items-center border-b border-slate-200 px-4">
        <MarcelFixLogo compact />
      </div>

      <nav
        aria-label="Navegación administrativa"
        className="flex-1 overflow-y-auto space-y-1 px-4 py-4"
      >
        {navigationItems.map((item) => {
          const Icon = item.icon;

          const isActive =
            item.href === "/admin"
              ? pathname === "/admin"
              : pathname.startsWith(item.href);

          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={isActive ? "page" : undefined}
              className={`flex min-h-10 items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition ${
                isActive
                  ? "bg-primary text-primary-foreground shadow-sm"
                  : "text-slate-600 hover:bg-slate-100 hover:text-slate-950"
              }`}
            >
              <Icon
                aria-hidden="true"
                className={[
                  "h-5 w-5 shrink-0",
                  isActive ? "text-primary-foreground" : "",
                ].join(" ")}
                strokeWidth={1.8}
              />

              <span
                className={isActive ? "text-primary-foreground" : undefined}
              >
                {item.label}
              </span>
            </Link>
          );
        })}
      </nav>

      <div className="border-t border-slate-200 p-4">
        <div className="flex items-center gap-3 px-2 py-2 text-sm text-slate-500">
          <MapPin aria-hidden="true" className="h-5 w-5" strokeWidth={1.8} />

          <span>Administrador</span>
        </div>
      </div>
    </aside>
  );
}
