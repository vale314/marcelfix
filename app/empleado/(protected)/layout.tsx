import type { ReactNode } from "react";
import { redirect } from "next/navigation";

import { EmployeeHeader } from "@/components/employee/employee-header";
import { EmployeeSidebar } from "@/components/employee/employee-sidebar";
import { getEmployeeSessionBranch } from "@/features/employee/auth/queries/get-employee-session-branch";

type EmployeeProtectedLayoutProps = {
  children: ReactNode;
};

export default async function EmployeeProtectedLayout({
  children,
}: EmployeeProtectedLayoutProps) {
  const branch = await getEmployeeSessionBranch();

  if (!branch) {
    redirect("/empleado/login");
  }

  return (
    <div className="min-h-screen bg-slate-50">
      <EmployeeSidebar branchName={branch.name} />

      <EmployeeHeader branchName={branch.name} />

      <div className="pt-16 lg:pl-64">{children}</div>
    </div>
  );
}
