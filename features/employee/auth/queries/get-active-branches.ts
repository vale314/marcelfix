import "server-only";

import { createAdminClient } from "@/lib/supabase/admin";

export type EmployeeLoginBranch = {
  id: string;
  name: string;
};

export async function getActiveBranches(): Promise<EmployeeLoginBranch[]> {
  const supabase = createAdminClient();

  const { data, error } = await supabase
    .from("sucursales")
    .select("id, nombre")
    .eq("activo", true)
    .order("nombre", { ascending: true });

  if (error) {
    throw new Error(
      `No fue posible consultar las sucursales: ${error.message}`,
    );
  }

  return data.map((branch) => ({
    id: branch.id,
    name: branch.nombre,
  }));
}
