import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";

import { isCatalogId } from "@/features/equipment-catalog/lib/equipment-catalog";
import type { EquipmentCatalogOption } from "@/features/equipment-catalog/lib/equipment-catalog";
import type { Database } from "@/types/database.types";

type CatalogEquipmentResult =
  | { status: "success"; brand: EquipmentCatalogOption; model: EquipmentCatalogOption }
  | { status: "not_found" }
  | { status: "error" };

// El llamador valida la sesión antes de utilizar el cliente privado.
export async function getCatalogEquipment(
  supabase: SupabaseClient<Database>,
  modelId: string,
): Promise<CatalogEquipmentResult> {
  if (!isCatalogId(modelId)) return { status: "not_found" };
  const { data, error } = await supabase.from("modelos_catalogo")
    .select("id, nombre, brand:marcas_catalogo!fk_modelos_catalogo_marca!inner(id, nombre)")
    .eq("id", modelId)
    .eq("activo", true)
    .eq("brand.activo", true)
    .abortSignal(AbortSignal.timeout(12_000))
    .maybeSingle();
  if (error) return { status: "error" };
  if (!data?.brand) return { status: "not_found" };
  return {
    status: "success",
    brand: { id: data.brand.id, name: data.brand.nombre },
    model: { id: data.id, name: data.nombre },
  };
}
