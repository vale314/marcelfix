import { FileCheck2, MapPin, MousePointerClick, Users } from "lucide-react";
import { Suspense } from "react";

import { ActivityChart } from "@/features/admin/metrics/components/activity-chart";
import { EmployeeActivityTable } from "@/features/admin/metrics/components/employee-activity-table";
import { MetricCard } from "@/features/admin/metrics/components/metric-card";
import { MetricsFilters } from "@/features/admin/metrics/components/metrics-filters";
import { RepairedEquipmentByBrand } from "@/features/admin/metrics/components/repaired-equipment-by-brand";
import {
  resolveMetricsFilters,
  type MetricsSearchParams,
} from "@/features/admin/metrics/lib/resolve-metrics-filters";
import { getMetricsSummary } from "@/features/admin/metrics/queries/get-metrics-summary";
import { getPeriodActivity } from "@/features/admin/metrics/queries/get-period-activity";
import { getRepairedEquipmentByBrand } from "@/features/admin/metrics/queries/get-repaired-equipment-by-brand";
import { createClient } from "@/lib/supabase/server";
import { BranchActivityTable } from "@/features/admin/metrics/components/branch-activity-table";
import { MetricsCriteria } from "@/features/admin/metrics/components/metrics-criteria";

type AdminHomePageProps = {
  searchParams: Promise<MetricsSearchParams>;
};

export default async function AdminHomePage({
  searchParams,
}: AdminHomePageProps) {
  const resolvedSearchParams = await searchParams;
  const filters = resolveMetricsFilters(resolvedSearchParams);
  const supabase = await createClient();

  const [branchesResult, employeesResult, summary, periodActivity, brandRepairs] =
    await Promise.all([
      supabase
        .from("sucursales")
        .select("id, nombre")
        .eq("activo", true)
        .order("nombre"),
      supabase
        .from("empleados")
        .select("id, nombre_completo")
        .eq("activo", true)
        .order("nombre_completo"),
      getMetricsSummary(filters),
      getPeriodActivity(filters),
      getRepairedEquipmentByBrand(filters),
    ]);

  if (branchesResult.error) {
    throw new Error(
      `No fue posible consultar las sucursales: ${branchesResult.error.message}`,
    );
  }

  if (employeesResult.error) {
    throw new Error(
      `No fue posible consultar los empleados: ${employeesResult.error.message}`,
    );
  }

  const branches = branchesResult.data.map((branch) => ({
    id: branch.id,
    name: branch.nombre,
  }));

  const employees = employeesResult.data.map((employee) => ({
    id: employee.id,
    name: employee.nombre_completo,
  }));

  return (
    <main className="min-h-[calc(100vh-4rem)] bg-slate-50 px-6 py-8 xl:px-8">
      <div className="mx-auto max-w-[1200px] space-y-6">
        <header>
          <h1 className="text-3xl font-bold tracking-tight text-slate-950">
            Métricas
          </h1>

          <p className="mt-2 max-w-3xl text-sm leading-6 text-slate-500">
            Consulta la actividad operativa del sistema, el trabajo realizado
            por empleados y la comparación básica entre sucursales.
          </p>
        </header>

        <Suspense
          fallback={
            <div className="h-32 animate-pulse rounded-xl border border-slate-200 bg-white" />
          }
        >
          <MetricsFilters branches={branches} employees={employees} />
        </Suspense>

        <section
          aria-label="Resumen general"
          className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4"
        >
          <MetricCard
            title="Acciones realizadas"
            value={summary.actions}
            icon={MousePointerClick}
            tone="blue"
          />

          <MetricCard
            title="Folios entregados"
            value={summary.deliveredFolios}
            icon={FileCheck2}
            tone="gray"
          />

          <MetricCard
            title="Empleados activos"
            value={summary.employeesWithActivity}
            icon={Users}
            tone="orange"
          />

          <MetricCard
            title="Sucursales con actividad"
            value={summary.branchesWithActivity}
            icon={MapPin}
            tone="violet"
          />
        </section>

        <ActivityChart data={summary.activityByDay} />

        <RepairedEquipmentByBrand result={brandRepairs} />

        <EmployeeActivityTable rows={periodActivity.employees} />
        <BranchActivityTable rows={periodActivity.branches} />

        <MetricsCriteria />
      </div>
    </main>
  );
}
