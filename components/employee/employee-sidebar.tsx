"use client";

import {
  CirclePlus,
  ClipboardCheck,
  House,
  LoaderCircle,
  LogOut,
  MapPin,
  PackageCheck,
  PackageOpen,
  Truck,
  Wrench,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useFormStatus } from "react-dom";

import { MarcelFixLogo } from "@/components/brand/marcel-fix-logo";
import { employeeLogout } from "@/features/employee/auth/actions/employee-logout";

type EmployeeSidebarProps = {
  branchName: string;
};

const navigationItems = [
  {
    label: "Inicio",
    href: "/empleado",
    icon: House,
  },
  {
    label: "Nueva recepción",
    href: "/empleado/recepcion",
    icon: CirclePlus,
  },
  {
    label: "Reparaciones",
    href: "/empleado/reparaciones",
    icon: Wrench,
  },
  {
    label: "Traslados",
    href: "/empleado/traslados",
    icon: Truck,
  },
  {
    label: "Entregas",
    href: "/empleado/entregas",
    icon: PackageCheck,
  },
  {
    label: "Recibir equipo",
    href: "/empleado/recibir-equipo",
    icon: PackageOpen,
  },
  {
    label: "Auditoría",
    href: "/empleado/auditoria",
    icon: ClipboardCheck,
  },
];

export function EmployeeSidebar({ branchName }: EmployeeSidebarProps) {
  const pathname = usePathname();

  return (
    <aside className="fixed inset-y-0 left-0 z-40 hidden w-64 flex-col border-r border-slate-200 bg-white lg:flex">
      <div className="flex h-16 items-center border-b border-slate-200 px-4">
        <MarcelFixLogo compact />
      </div>

      <nav
        aria-label="Navegación de empleados"
        className="flex-1 space-y-1 px-4 py-4"
      >
        {navigationItems.map((item) => {
          const Icon = item.icon;

          const isActive =
            item.href === "/empleado"
              ? pathname === "/empleado"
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
                  "size-5 shrink-0",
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

      <div className="space-y-2 border-t border-slate-200 p-4">
        <div className="flex items-center gap-3 px-2 py-2 text-sm text-slate-500">
          <MapPin
            aria-hidden="true"
            className="size-5 shrink-0"
            strokeWidth={1.8}
          />

          <span className="truncate" title={branchName}>
            {branchName}
          </span>
        </div>

        <form action={employeeLogout}>
          <LogoutButton />
        </form>
      </div>
    </aside>
  );
}

function LogoutButton() {
  const { pending } = useFormStatus();

  return (
    <button
      type="submit"
      disabled={pending}
      className="flex min-h-10 w-full items-center gap-3 rounded-lg px-2 py-2 text-sm font-medium text-slate-600 transition hover:bg-red-50 hover:text-red-700 disabled:cursor-not-allowed disabled:opacity-50"
    >
      {pending ? (
        <LoaderCircle
          aria-hidden="true"
          className="size-5 shrink-0 animate-spin"
        />
      ) : (
        <LogOut
          aria-hidden="true"
          className="size-5 shrink-0"
          strokeWidth={1.8}
        />
      )}

      <span>{pending ? "Cerrando..." : "Cerrar sesión"}</span>
    </button>
  );
}
