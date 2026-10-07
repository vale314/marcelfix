import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { MarcelFixLogo } from "@/components/brand/marcel-fix-logo";
import { BranchLoginForm } from "@/features/employee/auth/components/branch-login-form";
import { getActiveBranches } from "@/features/employee/auth/queries/get-active-branches";
import { getEmployeeSessionBranch } from "@/features/employee/auth/queries/get-employee-session-branch";

export const metadata: Metadata = {
  title: "Acceso de empleados",
};

export default async function EmployeeLoginPage() {
  const sessionBranch = await getEmployeeSessionBranch();

  if (sessionBranch) {
    redirect("/empleado");
  }

  const branches = await getActiveBranches();

  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-50 px-4 py-10">
      <section className="w-full max-w-sm rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
        <div className="flex justify-center">
          <MarcelFixLogo />
        </div>

        <header className="mb-7 mt-6 text-center">
          <h1 className="text-2xl font-bold tracking-tight text-slate-950">
            Inicia sesión
          </h1>

          <p className="mt-2 text-sm leading-6 text-slate-500">
            Selecciona tu sucursal e ingresa el código de acceso.
          </p>
        </header>

        <BranchLoginForm branches={branches} />

        <footer className="mt-6 border-t border-slate-200 pt-5">
          <p className="text-center text-xs text-slate-500">
            ¿Problemas para acceder?{" "}
            <span className="font-semibold text-[var(--primary)]">
              Contacta al administrador
            </span>
          </p>
        </footer>
      </section>
    </main>
  );
}
