"use server";

import { getEmployeeSessionBranch } from "@/features/employee/auth/queries/get-employee-session-branch";
import {
  CATALOG_NAME_MAX_LENGTH, CATALOG_PAGE_SIZE, cleanCatalogName, getCatalogNameKey, isCatalogId,
  type EquipmentCatalogOption,
} from "@/features/equipment-catalog/lib/equipment-catalog";
import { createAdminClient } from "@/lib/supabase/admin";

export type EquipmentCatalogPage = {
  options: EquipmentCatalogOption[];
  page: number;
  total: number;
  hasNext: boolean;
};

export type EquipmentCatalogResult =
  | { status: "success"; data: EquipmentCatalogPage }
  | { status: "error"; message: string };

const failure = (message: string): EquipmentCatalogResult => ({ status: "error", message });

async function searchCatalog(query: string, page: number, brandId?: string): Promise<EquipmentCatalogResult> {
  if (typeof query !== "string" || cleanCatalogName(query).length > CATALOG_NAME_MAX_LENGTH ||
    !Number.isSafeInteger(page) || page < 1 || page > 10_000) {
    return failure("La búsqueda solicitada no es válida.");
  }
  if (brandId !== undefined && !isCatalogId(brandId)) return failure("Selecciona una marca válida del catálogo.");
  try {
    const branch = await getEmployeeSessionBranch();
    if (!branch) return failure("La sesión de la sucursal ya no es válida. Vuelve a iniciar sesión.");
    const supabase = createAdminClient();
    const from = (page - 1) * CATALOG_PAGE_SIZE;
    const pattern = "%" + getCatalogNameKey(query).replace(/[\\%_]/g, "\\$&") + "%";
    const request = brandId === undefined
      ? supabase.from("marcas_catalogo").select("id, nombre", { count: "exact" }).eq("activo", true)
      : supabase.from("modelos_catalogo")
        .select("id, nombre, brand:marcas_catalogo!fk_modelos_catalogo_marca!inner(id)", { count: "exact" })
        .eq("marca_id", brandId).eq("activo", true).eq("brand.activo", true);
    const { data, error, count } = await request.ilike("nombre_normalizado", pattern)
      .order("nombre_normalizado").order("id")
      .range(from, from + CATALOG_PAGE_SIZE - 1)
      .abortSignal(AbortSignal.timeout(12_000));
    if (error || count === null || !data) {
      console.error("Error al consultar el catálogo de equipos:", error?.code ?? "missing_count");
      return failure("No fue posible consultar el catálogo. Inténtalo nuevamente.");
    }
    return { status: "success", data: {
      options: data.map(row => ({ id: row.id, name: row.nombre })),
      page, total: count, hasNext: from + data.length < count,
    } };
  } catch {
    return failure("No fue posible consultar el catálogo. Inténtalo nuevamente.");
  }
}

export async function getEquipmentBrands(query = "", page = 1): Promise<EquipmentCatalogResult> {
  return searchCatalog(query, page);
}

export async function getEquipmentModels(brandId: string, query = "", page = 1): Promise<EquipmentCatalogResult> {
  if (!isCatalogId(brandId)) return failure("Selecciona una marca válida del catálogo.");
  return searchCatalog(query, page, brandId);
}
