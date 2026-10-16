import { LogOut } from "lucide-react";

import { adminLogout } from "@/features/auth/actions/admin-logout";
import { ChangePasswordModal } from "@/features/admin/profile/components/change-password-modal";
import { ReconfigureMfaModal } from "@/features/admin/profile/components/reconfigure-mfa-modal";
import type { AdminProfile } from "@/features/admin/profile/queries/get-admin-profile";

type AdminProfileContentProps = {
  profile: AdminProfile;
};

export function AdminProfileContent({ profile }: AdminProfileContentProps) {
  return (
    <div className="space-y-6">
      <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        <h2 className="text-lg font-semibold text-slate-950">
          Información de la cuenta
        </h2>

        <div className="mt-5">
          <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
            Correo electrónico
          </p>

          <p className="mt-1 text-sm font-semibold text-slate-950">
            {profile.email}
          </p>

          <p className="mt-3 text-sm text-slate-500">
            Este correo se utiliza para iniciar sesión en MarcelFix Admin.
          </p>
        </div>
      </section>

      <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        <header className="px-6 py-5">
          <h2 className="text-lg font-semibold text-slate-950">
            Seguridad de la cuenta
          </h2>
        </header>

        <div className="border-t border-slate-200 px-6 py-6">
          <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h3 className="text-sm font-semibold text-slate-700">
                Contraseña
              </h3>

              <p className="mt-2 text-sm text-slate-500">
                Actualiza la contraseña utilizada para acceder al sistema.
              </p>

              <p
                aria-label="Contraseña oculta"
                className="mt-4 font-mono text-sm font-semibold tracking-[0.25em] text-slate-950"
              >
                ••••••••••••
              </p>
            </div>

            <div className="shrink-0">
              <ChangePasswordModal />
            </div>
          </div>
        </div>

        <div className="border-t border-slate-200 px-6 py-6">
          <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h3 className="text-sm font-semibold text-slate-700">
                Autenticación en dos pasos
              </h3>

              <p className="mt-2 text-sm text-slate-500">
                Protege tu cuenta mediante un código generado por una aplicación
                de autenticación.
              </p>

              <div className="mt-4 flex flex-wrap items-center gap-3">
                <span className="text-sm font-semibold text-slate-600">
                  Estado
                </span>

                <span
                  className={`inline-flex rounded-full px-3 py-1 text-xs font-semibold ${
                    profile.isMfaEnabled
                      ? "bg-emerald-50 text-emerald-700"
                      : "bg-amber-50 text-amber-700"
                  }`}
                >
                  {profile.isMfaEnabled ? "Activo" : "Inactivo"}
                </span>
              </div>

              <p className="mt-4 text-sm text-slate-500">
                {profile.isMfaEnabled
                  ? "La autenticación en dos pasos está configurada para esta cuenta."
                  : "La autenticación en dos pasos debe configurarse para proteger la cuenta."}
              </p>
            </div>

            <div className="shrink-0">
              <ReconfigureMfaModal />
            </div>
          </div>
        </div>
      </section>

      <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        <header className="px-6 py-5">
          <h2 className="text-lg font-semibold text-slate-950">
            Acceso al taller
          </h2>
        </header>

        <div className="border-t border-slate-200 px-6 py-6">
          <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h3 className="text-sm font-semibold text-slate-700">
                Contraseña del taller
              </h3>

              <p className="mt-2 text-sm text-slate-500">
                Actualiza la contraseña que utilizan los técnicos para ingresar
                al taller.
              </p>

              <p
                aria-label="Contraseña del taller oculta"
                className="mt-4 font-mono text-sm font-semibold tracking-[0.25em] text-slate-950"
              >
                ••••••••••••
              </p>
            </div>

            <div className="shrink-0">
              <ChangePasswordModal target="workshop" />
            </div>
          </div>
        </div>
      </section>

      <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-lg font-semibold text-slate-950">Sesión</h2>

            <p className="mt-2 text-sm text-slate-500">
              Finaliza tu sesión actual en MarcelFix Admin.
            </p>
          </div>

          <form action={adminLogout}>
            <button
              type="submit"
              className="inline-flex h-10 items-center justify-center gap-2 rounded-lg border border-red-200 bg-red-50 px-4 text-sm font-semibold text-red-700 transition hover:bg-red-100"
            >
              <LogOut aria-hidden="true" className="size-4" strokeWidth={1.8} />
              Cerrar sesión
            </button>
          </form>
        </div>
      </section>
    </div>
  );
}
