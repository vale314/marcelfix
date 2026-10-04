import type { Metadata } from "next";

import { MarcelFixLogo } from "@/components/brand/marcel-fix-logo";
import { AdminLoginForm } from "@/features/auth/components/admin-login-form";

export const metadata: Metadata = {
  title: "Acceso administrativo",
};

export default function AdminLoginPage() {
  return (
    <main className="flex min-h-screen items-center justify-center px-4 py-10">
      <div className="w-full max-w-md">
        <div className="mb-8 flex justify-center">
          <MarcelFixLogo />
        </div>

        <section className="rounded-xl border border-border bg-surface p-6 shadow-sm sm:p-8">
          <header className="mb-7 text-center">
            <h1 className="text-2xl font-bold tracking-tight">
              Acceso administrativo
            </h1>

            <p className="mt-2 text-sm leading-6 text-muted-foreground">
              Ingresa tus credenciales para continuar.
            </p>
          </header>

          <AdminLoginForm />
        </section>

        <p className="mt-5 text-center text-xs text-muted-foreground">
          Acceso exclusivo para administración de MarcelFix.
        </p>
      </div>
    </main>
  );
}
