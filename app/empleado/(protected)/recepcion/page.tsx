import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { createReception } from "@/features/employee/reception/actions/create-reception";
import { NewReceptionForm } from "@/features/employee/reception/components/new-reception-form";
import { getEmployeeSessionBranch } from "@/features/employee/auth/queries/get-employee-session-branch";
import { getRepairCatalog } from "@/features/employee/reception/queries/get-repair-catalog";

export const metadata: Metadata = {
  title: "Nueva recepción",
};

export const maxDuration = 180;

export default async function NewReceptionPage() {
  const [branch, catalog] = await Promise.all([
    getEmployeeSessionBranch(),
    getRepairCatalog(),
  ]);

  if (!branch) {
    redirect("/empleado/login");
  }

  return (
    <main className="min-h-[calc(100vh-4rem)] bg-slate-50 px-6 py-8 xl:px-8">
      <div className="mx-auto max-w-[1200px]">
        <NewReceptionForm
          branchName={branch.name}
          catalog={catalog}
          createReception={createReception}
        />
      </div>
    </main>
  );
}
