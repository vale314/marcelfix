import { createClient } from "@/lib/supabase/server";

export type BranchOverview = {
  id: string;
  name: string;
  address: string;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
};

const uuidPattern =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export async function getBranchOverview(
  branchId: string,
): Promise<BranchOverview | null> {
  if (!uuidPattern.test(branchId)) {
    return null;
  }

  const supabase = await createClient();

  const { data: branch, error } = await supabase
    .from("sucursales")
    .select("id, nombre, direccion, activo, creado_en, actualizado_en")
    .eq("id", branchId)
    .maybeSingle();

  if (error) {
    throw new Error(`No fue posible consultar la sucursal: ${error.message}`);
  }

  if (!branch) {
    return null;
  }

  return {
    id: branch.id,
    name: branch.nombre,
    address: branch.direccion,
    isActive: branch.activo,
    createdAt: branch.creado_en,
    updatedAt: branch.actualizado_en,
  };
}
