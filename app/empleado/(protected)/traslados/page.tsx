import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { EmployeeTransfersList } from "@/features/employee/transfers/components/employee-transfers-list";
import { getEmployeeTransfers } from "@/features/employee/transfers/queries/get-employee-transfers";

export const metadata: Metadata = { title: "Traslados" };

type EmployeeTransfersPageProps = {
  searchParams: Promise<{
    tab?: string | string[];
    q?: string | string[];
    sort?: string | string[];
    page?: string | string[];
  }>;
};

export default async function EmployeeTransfersPage({
  searchParams,
}: EmployeeTransfersPageProps) {
  const params = await searchParams;
  const result = await getEmployeeTransfers({
    tab: params.tab,
    search: params.q,
    sort: params.sort,
    page: params.page,
  });

  if (!result) redirect("/empleado/login");

  return (
    <main className="px-4 py-6 lg:px-8 lg:py-8">
      <div className="mx-auto max-w-7xl space-y-6">
        <header>
          <h1 className="text-2xl font-bold tracking-tight text-slate-950">Traslados</h1>
          <p className="mt-2 text-sm text-slate-500">Controla los equipos enviados entre tu sucursal y el taller.</p>
        </header>
        <EmployeeTransfersList result={result} />
      </div>
    </main>
  );
}
