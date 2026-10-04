import { adminLogout } from "@/features/auth/actions/admin-logout";

export default function AdminHomePage() {
  return (
    <main className="min-h-screen bg-slate-50 px-6 py-10">
      <div className="mx-auto max-w-6xl">
        <section className="rounded-2xl border border-slate-200 bg-white p-8 shadow-sm">
          <div className="flex flex-col justify-between gap-6 sm:flex-row sm:items-start">
            <div>
              <p className="text-sm font-semibold text-[var(--primary)]">
                MarcelFix Administrador
              </p>

              <h1 className="mt-2 text-3xl font-semibold text-[var(--foreground)]">
                Acceso confirmado
              </h1>

              <p className="mt-3 text-[var(--muted-foreground)]">
                La sesión está protegida con correo, contraseña y verificación
                en dos pasos.
              </p>
            </div>

            <form action={adminLogout}>
              <button
                type="submit"
                className="h-10 rounded-lg border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-700 transition hover:bg-slate-100"
              >
                Cerrar sesión
              </button>
            </form>
          </div>
        </section>
      </div>
    </main>
  );
}
