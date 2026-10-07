import "server-only";

import { getBranchSession } from "@/lib/auth/branch-session";
import { createAdminClient } from "@/lib/supabase/admin";

export type EmployeeSessionBranch = {
  id: string;
  name: string;
  expiresAt: number;
};

export async function getEmployeeSessionBranch(): Promise<EmployeeSessionBranch | null> {
  const session = await getBranchSession();

  if (!session) {
    return null;
  }

  const supabase = createAdminClient();

  const { data: branch, error } = await supabase
    .from("sucursales")
    .select("id, nombre")
    .eq("id", session.branchId)
    .eq("activo", true)
    .maybeSingle();

  if (error) {
    throw new Error(
      `No fue posible validar la sesión de la sucursal: ${error.message}`,
    );
  }

  if (!branch) {
    return null;
  }

  return {
    id: branch.id,
    name: branch.nombre,
    expiresAt: session.expiresAt,
  };
}
