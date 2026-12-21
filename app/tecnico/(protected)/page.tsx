import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { connection } from "next/server";

import { WorkshopDashboard } from "@/features/technician/dashboard/components/workshop-dashboard";
import { getWorkshopDashboard } from "@/features/technician/dashboard/queries/get-workshop-dashboard";

export const metadata: Metadata = {
  title: "Inicio del taller",
};

export default async function TechnicianDashboardPage() {
  // La sesión y las métricas del taller pertenecen a la solicitud actual.
  await connection();
  const result = await getWorkshopDashboard();

  if (!result) {
    redirect("/tecnico/login");
  }

  return (
    <main className="px-4 py-6 lg:px-8 lg:py-8">
      <WorkshopDashboard data={result} />
    </main>
  );
}
