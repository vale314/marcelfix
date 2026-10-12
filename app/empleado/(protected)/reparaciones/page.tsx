import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { EmployeeRepairsList } from "@/features/employee/repairs/components/employee-repairs-list";
import { getEmployeeRepairs } from "@/features/employee/repairs/queries/get-employee-repairs";

export const metadata: Metadata = {
  title: "Reparaciones",
};

type EmployeeRepairsPageProps = {
  searchParams: Promise<{
    q?: string | string[];
    sort?: string | string[];
    page?: string | string[];
  }>;
};

export default async function EmployeeRepairsPage({
  searchParams,
}: EmployeeRepairsPageProps) {
  const params = await searchParams;

  const result = await getEmployeeRepairs({
    search: params.q,
    sort: params.sort,
    page: params.page,
  });

  if (!result) {
    redirect("/empleado/login");
  }

  return (
    <main className="px-4 py-6 lg:px-8 lg:py-8">
      <div className="mx-auto max-w-7xl space-y-6">
        <header>
          <h1 className="text-2xl font-bold tracking-tight text-slate-950">
            Reparaciones
          </h1>

          <p className="mt-2 text-sm text-slate-500">
            Consulta los equipos registrados en tu sucursal y su estado global.
          </p>
        </header>

        <EmployeeRepairsList
          key={JSON.stringify(result.filters)}
          result={result}
        />
      </div>
    </main>
  );
}
