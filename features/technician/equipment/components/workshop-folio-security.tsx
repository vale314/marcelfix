"use client";

import { EmployeeFolioSecurityView } from "@/features/employee/repairs/components/employee-folio-security";
import type { EmployeeFolioSecurity } from "@/features/employee/repairs/lib/folio-security";
import { revealWorkshopFolioSecurityField } from "@/features/technician/equipment/actions/reveal-workshop-folio-security-field";

export function WorkshopFolioSecurityView({
  folioId,
  data,
}: {
  folioId: string;
  data: EmployeeFolioSecurity;
}) {
  return (
    <EmployeeFolioSecurityView
      key={folioId}
      folioId={folioId}
      data={data}
      revealFieldAction={revealWorkshopFolioSecurityField}
    />
  );
}
