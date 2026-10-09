import type { ReactNode } from "react";
import { redirect } from "next/navigation";

import { TechnicianHeader } from "@/components/technician/technician-header";
import { TechnicianSidebar } from "@/components/technician/technician-sidebar";
import { getWorkshopSession } from "@/features/technician/auth/queries/get-workshop-session";
import { WorkshopQuotationNotification } from "@/features/technician/quotations/components/workshop-quotation-notification";
import { WorkshopQuotationsProvider } from "@/features/technician/quotations/components/workshop-quotations-provider";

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
    <WorkshopQuotationsProvider>
      <div className="min-h-screen bg-slate-50">
        <TechnicianSidebar />

        <TechnicianHeader />

        <div className="pt-16 lg:pl-64">{children}</div>

        <WorkshopQuotationNotification />
      </div>
    </WorkshopQuotationsProvider>
  );
}
