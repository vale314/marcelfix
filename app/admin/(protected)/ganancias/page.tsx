import Link from "next/link";
import { gainAction } from "@/features/admin/ganancias/actions";
import { GainPanel } from "@/features/admin/ganancias/panel";

export const metadata = { title: "Ganancias" };
export default async function GainsPage() {
  const result = await gainAction("config", {});
  return (
    <main className="min-h-[calc(100vh-4rem)] bg-slate-50 px-4 py-7 sm:px-6 xl:px-8">
      <div className="mx-auto max-w-[1200px] space-y-6">
        <header className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-3xl font-bold tracking-tight text-slate-950">
              Ganancias
            </h1>
            <p className="mt-1 text-sm text-slate-500">
              Define cuánto se suma al costo del taller en cada reparación.
            </p>
          </div>
          <Link
            href="/admin/auditorias?tipo=ganancias"
            className="text-sm font-semibold text-blue-700 hover:underline"
          >
            Historial de cambios
          </Link>
        </header>
        {result.ok ? (
          <GainPanel initial={result.data} />
        ) : (
          <p
            role="alert"
            className="rounded-xl border border-amber-200 bg-amber-50 p-4"
          >
            {result.message}
          </p>
        )}
      </div>
    </main>
  );
}
