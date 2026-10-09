import type { ReactNode } from "react";
import { redirect } from "next/navigation";

import { TechnicianHeader } from "@/components/technician/technician-header";
import { TechnicianSidebar } from "@/components/technician/technician-sidebar";
import { getWorkshopSession } from "@/features/technician/auth/queries/get-workshop-session";

type TechnicianProtectedLayoutProps = {
  children: ReactNode;
};

export default async function TechnicianProtectedLayout({
  children,
}: TechnicianProtectedLayoutProps) {
  const session = await getWorkshopSession();

  if (!session) {
    redirect("/tecnico/login");
  }

  return (
    <div className="min-h-screen bg-slate-50">
      <TechnicianSidebar />

      <TechnicianHeader />

      <div className="pt-16 lg:pl-64">{children}</div>
    </div>
  );
}
