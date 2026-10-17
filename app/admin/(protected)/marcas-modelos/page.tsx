import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";

import { CatalogFiltersView } from "@/features/admin/equipment-catalog/components/catalog-filters";
import { CreateAdminCatalogButton } from "@/features/admin/equipment-catalog/components/create-admin-catalog-button";
import { CatalogTables } from "@/features/admin/equipment-catalog/components/catalog-tables";
import { ADMIN_CATALOG_PATH, getCatalogHref, resolveCatalogFilters, type CatalogSearchParams } from "@/features/admin/equipment-catalog/lib/catalog";
import { getAdminCatalog } from "@/features/admin/equipment-catalog/queries/get-admin-catalog";

export const metadata: Metadata = { title: "Marcas y modelos" };

export default async function AdminEquipmentCatalogPage({ searchParams }: {
  searchParams: Promise<CatalogSearchParams>;
}) {
  const filters = resolveCatalogFilters(await searchParams);
  const result = await getAdminCatalog(filters);
  if (result.status === "unauthorized") redirect("/admin/login");
  if (result.status === "success" && result.data.filters.page !== filters.page) {
    redirect(getCatalogHref(result.data.filters));
  }

  return (
    <main className="min-h-[calc(100vh-4rem)] bg-slate-50 px-6 py-8 xl:px-8">
      <div className="mx-auto max-w-[1200px] space-y-6">
        <header className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <h1 className="text-3xl font-bold tracking-tight text-slate-950">Marcas y modelos</h1>
            <p className="mt-2 text-sm text-slate-500">Agrega equipos al catálogo y corrige sus nombres o disponibilidad para recepción.</p>
          </div>
          <CreateAdminCatalogButton />
        </header>
        {result.status === "error" ? (
          <div className="space-y-4">
            <p role="alert" className="rounded-xl border border-red-200 bg-red-50 p-5 text-sm text-red-700">{result.message}</p>
            <Link href="/admin" className="text-sm font-semibold text-blue-700 hover:underline">Volver al inicio</Link>
          </div>
        ) : (
          <>
            <nav aria-label="Secciones del catálogo" className="flex gap-2 rounded-xl border border-slate-200 bg-white p-2 shadow-sm">
              {(["marcas", "modelos"] as const).map(tab => (
                <Link key={tab} href={`${ADMIN_CATALOG_PATH}?tab=${tab}`} aria-current={filters.tab === tab ? "page" : undefined}
                  className={`inline-flex min-h-11 items-center gap-2 rounded-lg px-5 text-sm font-semibold ${filters.tab === tab ? "bg-blue-50 text-blue-700" : "text-slate-600 hover:bg-slate-50"}`}>
                  {tab === "marcas" ? "Marcas" : "Modelos"}
                  <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs text-slate-600">
                    {(tab === "marcas" ? result.data.brandCount : result.data.modelCount).toLocaleString("es-MX")}
                  </span>
                </Link>
              ))}
            </nav>
            <CatalogFiltersView filters={filters} />
            <CatalogTables data={result.data} />
          </>
        )}
      </div>
    </main>
  );
}
