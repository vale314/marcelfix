"use server";

import { getEmployeeSessionBranch } from "@/features/employee/auth/queries/get-employee-session-branch";
import {
  cleanCatalogName, isCatalogId, isCatalogName, parseSavedCatalogEquipment,
  type SavedCatalogEquipment,
} from "@/features/equipment-catalog/lib/equipment-catalog";
import { hashAccessCode } from "@/lib/security/access-code";
import { createAdminClient } from "@/lib/supabase/admin";

export type CreateCatalogEquipmentInput = {
  brandId?: string;
  brandName?: string;
  modelName: string;
  employeeNip: string;
};

export type CreateCatalogEquipmentResult =
  | { status: "success"; data: SavedCatalogEquipment }
  | { status: "error"; message: string };

function failure(message: string): CreateCatalogEquipmentResult { return { status: "error", message }; }

export async function createCatalogEquipment(input: CreateCatalogEquipmentInput): Promise<CreateCatalogEquipmentResult> {
  if (!input || typeof input !== "object" || Array.isArray(input) ||
    !isCatalogName(input.modelName) || typeof input.employeeNip !== "string" || !/^\d{4}$/.test(input.employeeNip)) {
    return failure("Revisa el modelo y tu NIP de empleado de 4 dígitos.");
  }
  const hasBrandId = input.brandId !== undefined;
  const hasBrandName = input.brandName !== undefined;
  if (hasBrandId === hasBrandName || (hasBrandId && !isCatalogId(input.brandId)) ||
    (hasBrandName && !isCatalogName(input.brandName))) return failure("Selecciona una marca existente o ingresa una marca nueva válida.");

  try {
    const branch = await getEmployeeSessionBranch();
    if (!branch) return failure("La sesión de la sucursal ya no es válida. Vuelve a iniciar sesión.");
    const { data, error } = await createAdminClient().rpc("crear_equipo_catalogo_v1", {
      p_sucursal_id: branch.id,
      p_nip_hash: hashAccessCode(input.employeeNip, "employee"),
      p_modelo_nombre: cleanCatalogName(input.modelName),
      ...(hasBrandId ? { p_marca_id: input.brandId } : { p_marca_nombre: cleanCatalogName(input.brandName!) }),
    }).abortSignal(AbortSignal.timeout(12_000));
    if (error) {
      const message = error.message;
      if (message.includes("MF_CATALOG_NIP_INVALID")) return failure("El NIP no corresponde a un empleado activo.");
      if (message.includes("MF_CATALOG_BRANCH_INVALID")) return failure("La sucursal ya no está disponible. Vuelve a iniciar sesión.");
      if (message.includes("MF_CATALOG_BRAND_NOT_FOUND")) return failure("La marca ya no está disponible. Busca nuevamente la marca.");
      if (message.includes("MF_CATALOG_INVALID")) return failure("Revisa la marca y el modelo. Cada nombre admite hasta 120 caracteres.");
      if (message.includes("MF_CATALOG_CHANGED")) return failure("El catálogo cambió durante el alta. Inténtalo nuevamente.");
      console.error("Error al agregar equipo al catálogo:", error.code);
      return failure("No fue posible confirmar el alta del equipo. Inténtalo nuevamente.");
    }
    const saved = parseSavedCatalogEquipment(data);
    return saved ? { status: "success", data: saved }
      : failure("No fue posible confirmar el alta del equipo. Inténtalo nuevamente.");
  } catch {
    return failure("No fue posible confirmar el alta del equipo. Inténtalo nuevamente.");
  }
}
