import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";

import { BranchInformationCard } from "@/features/admin/branches/components/branch-information-card";
import { ChangeBranchPinModal } from "@/features/admin/branches/components/change-branch-pin-modal";
import { EditBranchModal } from "@/features/admin/branches/components/edit-branch-modal";
import { getBranchOverview } from "@/features/admin/branches/queries/get-branch-overview";

type BranchDetailPageProps = {
  params: Promise<{
    branchId: string;
  }>;
};

export default async function BranchDetailPage({
  params,
}: BranchDetailPageProps) {
  const { branchId } = await params;
  const branch = await getBranchOverview(branchId);

  if (!branch) {
    notFound();
  }

  return (
    <main className="min-h-[calc(100vh-4rem)] bg-slate-50 px-6 py-8 xl:px-8">
      <div className="mx-auto max-w-[1200px] space-y-6">
        <header>
          <Link
            href="/admin/sucursales"
            className="inline-flex items-center gap-2 text-sm font-semibold text-slate-500 transition hover:text-[var(--primary)]"
          >
            <ArrowLeft aria-hidden="true" className="size-4" />
            Volver a sucursales
          </Link>

          <div className="mt-5 flex flex-col gap-5 sm:flex-row sm:items-start sm:justify-between">
            <div>
              <div className="flex flex-wrap items-center gap-3">
                <h1 className="text-3xl font-bold tracking-tight text-slate-950">
                  {branch.name}
                </h1>

                <span
                  className={`rounded-full px-3 py-1 text-xs font-semibold ${
                    branch.isActive
                      ? "bg-emerald-50 text-emerald-700"
                      : "bg-slate-200 text-slate-600"
                  }`}
                >
                  {branch.isActive ? "Activo" : "Inactivo"}
                </span>
              </div>

              <p className="mt-2 text-sm text-slate-500">
                Consulta y administra la información de esta sucursal.
              </p>
            </div>

            <div className="flex shrink-0 items-center gap-2">
              <EditBranchModal
                branchId={branch.id}
                branchName={branch.name}
                branchAddress={branch.address}
                branchIsActive={branch.isActive}
              />
            </div>
          </div>
        </header>

        <BranchInformationCard
          branch={branch}
          changePinControl={<ChangeBranchPinModal branchId={branch.id} />}
        />
      </div>
    </main>
  );
}
