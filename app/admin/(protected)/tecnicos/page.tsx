import { CreateTechnicianModal } from "@/features/admin/technicians/components/create-technician-modal";
import { TechniciansFilters } from "@/features/admin/technicians/components/technicians-filters";
import { TechniciansTable } from "@/features/admin/technicians/components/technicians-table";
import {
  resolveTechniciansFilters,
  type TechniciansSearchParams,
} from "@/features/admin/technicians/lib/resolve-technicians-filters";
import { getTechniciansList } from "@/features/admin/technicians/queries/get-technicians-list";

type TechniciansPageProps = {
  searchParams: Promise<TechniciansSearchParams>;
};

export default async function TechniciansPage({
  searchParams,
}: TechniciansPageProps) {
  const resolvedSearchParams = await searchParams;
  const filters = resolveTechniciansFilters(resolvedSearchParams);
  const result = await getTechniciansList(filters);

  return (
    <main className="min-h-[calc(100vh-4rem)] bg-slate-50 px-6 py-8 xl:px-8">
      <div className="mx-auto max-w-[1200px] space-y-6">
        <header className="flex flex-col gap-5 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <h1 className="text-3xl font-bold tracking-tight text-slate-950">
              Técnicos
            </h1>

            <p className="mt-2 text-sm text-slate-500">
              Administra los técnicos del taller y consulta su actividad.
            </p>
          </div>

          <CreateTechnicianModal />
        </header>

        <TechniciansFilters filters={filters} />

        <TechniciansTable result={result} filters={filters} />
      </div>
    </main>
  );
}
