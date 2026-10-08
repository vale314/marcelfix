import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { DashboardAttentionTable } from "@/features/employee/dashboard/components/dashboard-attention-table";
import { DashboardMetrics } from "@/features/employee/dashboard/components/dashboard-metrics";
import { DashboardRecentActivity } from "@/features/employee/dashboard/components/dashboard-recent-activity";
import { getEmployeeDashboard } from "@/features/employee/dashboard/queries/get-employee-dashboard";
import { getEmployeeSessionBranch } from "@/features/employee/auth/queries/get-employee-session-branch";

export const metadata: Metadata = {
  title: "Inicio | MarcelFix",
};

export default async function EmployeeDashboardPage() {
  const branch = await getEmployeeSessionBranch();

  if (!branch) {
    redirect("/empleado/login");
  }

  const dashboard = await getEmployeeDashboard(branch.id);
  const greeting = getGreeting();

  return (
    <main className="min-h-[calc(100vh-4rem)] bg-slate-50 px-6 py-8 xl:px-8">
      <div className="mx-auto max-w-[1500px] space-y-6">
        <header>
          <h1 className="text-3xl font-bold tracking-tight text-slate-950">
            {greeting}
          </h1>

          <p className="mt-2 text-sm text-slate-500">
            Este es el resumen operativo de{" "}
            <span className="font-semibold text-slate-700">{branch.name}</span>.
          </p>
        </header>

        <DashboardMetrics metrics={dashboard.metrics} />

        <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,2fr)_minmax(340px,1fr)]">
          <DashboardAttentionTable items={dashboard.attention} />

          <DashboardRecentActivity items={dashboard.recentActivity} />
        </div>
      </div>
    </main>
  );
}

function getGreeting() {
  const hourFormatter = new Intl.DateTimeFormat("es-MX", {
    hour: "numeric",
    hourCycle: "h23",
    timeZone: "America/Mexico_City",
  });

  const hour = Number(hourFormatter.format(new Date()));

  if (hour < 12) {
    return "Buenos días";
  }

  if (hour < 19) {
    return "Buenas tardes";
  }

  return "Buenas noches";
}
