import { CreateEmployeeModal } from "@/features/admin/employees/components/create-employee-modal";
import { EmployeesFilters } from "@/features/admin/employees/components/employees-filters";
import { EmployeesTable } from "@/features/admin/employees/components/employees-table";
import {
  resolveEmployeesFilters,
  type EmployeesSearchParams,
} from "@/features/admin/employees/lib/resolve-employees-filters";
import { getEmployeesList } from "@/features/admin/employees/queries/get-employees-list";

type EmployeesPageProps = {
  searchParams: Promise<EmployeesSearchParams>;
};

export default async function EmployeesPage({
  searchParams,
}: EmployeesPageProps) {
  const resolvedSearchParams = await searchParams;
  const filters = resolveEmployeesFilters(resolvedSearchParams);
  const result = await getEmployeesList(filters);

  return (
    <main className="min-h-[calc(100vh-4rem)] bg-slate-50 px-6 py-8 xl:px-8">
      <div className="mx-auto max-w-[1200px] space-y-6">
        <header className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <h1 className="text-3xl font-bold tracking-tight text-slate-950">
              Empleados
            </h1>

            <p className="mt-2 text-sm leading-6 text-slate-500">
              Administra los empleados del sistema y consulta su actividad.
            </p>
          </div>

          <CreateEmployeeModal />
        </header>

        <EmployeesFilters filters={filters} />

        <EmployeesTable result={result} filters={filters} />
      </div>
    </main>
  );
}
