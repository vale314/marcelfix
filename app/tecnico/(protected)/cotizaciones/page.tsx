import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { getWorkshopSession } from "@/features/technician/auth/queries/get-workshop-session";

export const metadata: Metadata = {
  title: "Cotizaciones del taller",
};

export default async function WorkshopQuotationsPage() {
  const session = await getWorkshopSession();

  if (!session) {
    redirect("/tecnico/login");
  }

  return (
    <main className="px-4 py-6 lg:px-8 lg:py-8">
      <div className="mx-auto max-w-6xl">
        <h1 className="text-2xl font-bold text-slate-900">Cotizaciones</h1>

        <p className="mt-2 text-sm text-slate-500">
          Solicitudes de cotización de las sucursales.
        </p>

        <section className="mt-6 rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
          <h2 className="text-base font-semibold text-slate-900">
            Módulo en preparación
          </h2>

          <p className="mt-2 text-sm text-slate-500">
            Aquí se atenderán las solicitudes de cotización.
          </p>
        </section>
      </div>
    </main>
  );
}
