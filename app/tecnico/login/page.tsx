import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { MarcelFixLogo } from "@/components/brand/marcel-fix-logo";
import { WorkshopLoginForm } from "@/features/technician/auth/components/workshop-login-form";
import { getWorkshopSession } from "@/features/technician/auth/queries/get-workshop-session";

export const metadata: Metadata = {
  title: "Acceso al taller",
};

export default async function WorkshopLoginPage() {
  const session = await getWorkshopSession();

  if (session) {
    redirect("/tecnico");
  }

  return (
    <main className="flex min-h-screen items-center justify-center px-4 py-10">
      <div className="w-full max-w-md">
        <div className="mb-8 flex justify-center">
          <MarcelFixLogo />
        </div>

        <section className="rounded-xl border border-border bg-surface p-6 shadow-sm sm:p-8">
          <header className="mb-7 text-center">
            <h1 className="text-2xl font-bold tracking-tight">
              Acceso al taller
            </h1>

            <p className="mt-2 text-sm leading-6 text-muted-foreground">
              Ingresa la contraseña del taller para continuar.
            </p>
          </header>

          <WorkshopLoginForm />
        </section>

        <p className="mt-5 text-center text-xs text-muted-foreground">
          Acceso exclusivo para los técnicos de MarcelFix.
        </p>
      </div>
    </main>
  );
}
