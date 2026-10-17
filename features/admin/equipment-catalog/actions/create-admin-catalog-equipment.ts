"use server";

import { revalidatePath } from "next/cache";

import { ADMIN_CATALOG_PATH } from "@/features/admin/equipment-catalog/lib/catalog";
import { getAdminCatalogSession } from "@/features/admin/equipment-catalog/queries/get-admin-catalog-session";
import {
  cleanCatalogName, isCatalogId, isCatalogName, parseSavedCatalogEquipment,
  type SavedCatalogEquipment,
} from "@/features/equipment-catalog/lib/equipment-catalog";
import { createAdminClient } from "@/lib/supabase/admin";

type CreateAdminCatalogInput = {
  brandId?: string;
  brandName?: string;
  modelName: string;
};

export type CreateAdminCatalogResult =
  | { status: "success"; data: SavedCatalogEquipment }
  | { status: "error"; message: string };

const failure = (message: string): CreateAdminCatalogResult => ({ status: "error", message });

export async function createAdminCatalogEquipment(input: CreateAdminCatalogInput): Promise<CreateAdminCatalogResult> {
  if (!input || typeof input !== "object" || Array.isArray(input) || !isCatalogName(input.modelName)) {
    return failure("Ingresa un modelo válido de hasta 120 caracteres.");
  }
  const hasBrandId = input.brandId !== undefined;
  const hasBrandName = input.brandName !== undefined;
  if (hasBrandId === hasBrandName || (hasBrandId && !isCatalogId(input.brandId)) ||
    (hasBrandName && !isCatalogName(input.brandName))) {
    return failure("Selecciona una marca existente o ingresa una marca nueva válida.");
  }
  try {
    const session = await getAdminCatalogSession();
    if (!session) return failure("Tu sesión administrativa no es válida. Inicia sesión y completa la verificación.");
    const { data, error } = await createAdminClient().rpc("crear_equipo_catalogo_admin_v1", {
      p_admin_id: session.adminId,
      p_modelo_nombre: cleanCatalogName(input.modelName),
      ...(hasBrandId ? { p_marca_id: input.brandId } : { p_marca_nombre: cleanCatalogName(input.brandName!) }),
    }).abortSignal(AbortSignal.timeout(12_000));
    if (error) {
      if (error.message.includes("MF_CATALOG_BRAND_NOT_FOUND")) {
        return failure("La marca ya no está disponible. Busca nuevamente la marca.");
      }
      if (error.message.includes("MF_CATALOG_INVALID")) {
        return failure("Revisa la marca y el modelo. Cada nombre admite hasta 120 caracteres.");
      }
      if (error.message.includes("MF_CATALOG_CHANGED")) {
        return failure("El catálogo cambió durante el alta. Inténtalo nuevamente.");
      }
      console.error("Error al agregar equipo al catálogo desde admin:", error.code);
      return failure("No fue posible confirmar el alta del equipo. Inténtalo nuevamente.");
    }
    const saved = parseSavedCatalogEquipment(data);
    if (!saved) return failure("No fue posible confirmar el alta del equipo. Inténtalo nuevamente.");
    revalidatePath(ADMIN_CATALOG_PATH);
    revalidatePath("/empleado/recepcion");
    return { status: "success", data: saved };
  } catch {
    return failure("No fue posible confirmar el alta del equipo. Inténtalo nuevamente.");
  }
}
