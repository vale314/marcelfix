import { BranchesFilters } from "@/features/admin/branches/components/branches-filters";
import { BranchesTable } from "@/features/admin/branches/components/branches-table";
import { CreateBranchModal } from "@/features/admin/branches/components/create-branch-modal";
import {
  resolveBranchesFilters,
  type BranchesSearchParams,
} from "@/features/admin/branches/lib/resolve-branches-filters";
import { getBranchesList } from "@/features/admin/branches/queries/get-branches-list";

type BranchesPageProps = {
  searchParams: Promise<BranchesSearchParams>;
};

export default async function BranchesPage({
  searchParams,
}: BranchesPageProps) {
  const resolvedSearchParams = await searchParams;
  const filters = resolveBranchesFilters(resolvedSearchParams);
  const result = await getBranchesList(filters);

  return (
    <main className="min-h-[calc(100vh-4rem)] bg-slate-50 px-6 py-8 xl:px-8">
      <div className="mx-auto max-w-[1200px] space-y-6">
        <header className="flex flex-col gap-5 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <h1 className="text-3xl font-bold tracking-tight text-slate-950">
              Sucursales
            </h1>

            <p className="mt-2 text-sm text-slate-500">
              Administra las sucursales del taller y sus datos de acceso.
            </p>
          </div>

          <CreateBranchModal />
        </header>

        <BranchesFilters filters={filters} />

        <BranchesTable result={result} filters={filters} />
      </div>
    </main>
  );
}
