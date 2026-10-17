"use server";

import { getAdminCatalogSession } from "@/features/admin/equipment-catalog/queries/get-admin-catalog-session";
import type { EquipmentCatalogResult } from "@/features/employee/reception/actions/get-equipment-catalog";
import {
  CATALOG_NAME_MAX_LENGTH, CATALOG_PAGE_SIZE, cleanCatalogName, getCatalogNameKey, isCatalogId,
} from "@/features/equipment-catalog/lib/equipment-catalog";

const failure = (message: string): EquipmentCatalogResult => ({ status: "error", message });

async function searchOptions(query: string, page: number, brandId?: string): Promise<EquipmentCatalogResult> {
  if (typeof query !== "string" || cleanCatalogName(query).length > CATALOG_NAME_MAX_LENGTH ||
    !Number.isSafeInteger(page) || page < 1 || page > 10_000 ||
    (brandId !== undefined && !isCatalogId(brandId))) {
    return failure("La búsqueda solicitada no es válida.");
  }
  try {
    const session = await getAdminCatalogSession();
    if (!session) return failure("Tu sesión administrativa no es válida. Inicia sesión y completa la verificación.");
    const from = (page - 1) * CATALOG_PAGE_SIZE;
    const pattern = "%" + getCatalogNameKey(query).replace(/[\\%_]/g, "\\$&") + "%";
    const request = brandId === undefined
      ? session.supabase.from("marcas_catalogo").select("id, nombre", { count: "exact" }).eq("activo", true)
      : session.supabase.from("modelos_catalogo")
        .select("id, nombre, brand:marcas_catalogo!fk_modelos_catalogo_marca!inner(id)", { count: "exact" })
        .eq("marca_id", brandId).eq("activo", true).eq("brand.activo", true);
    const { data, error, count } = await request.ilike("nombre_normalizado", pattern)
      .order("nombre_normalizado").order("id").range(from, from + CATALOG_PAGE_SIZE - 1)
      .abortSignal(AbortSignal.timeout(12_000));
    if (error || !data || count === null) return failure("No fue posible consultar el catálogo. Inténtalo nuevamente.");
    return { status: "success", data: {
      options: data.map(row => ({ id: row.id, name: row.nombre })),
      page, total: count, hasNext: from + data.length < count,
    } };
  } catch {
    return failure("No fue posible consultar el catálogo. Inténtalo nuevamente.");
  }
}

export async function getAdminEquipmentBrands(query = "", page = 1): Promise<EquipmentCatalogResult> {
  return searchOptions(query, page);
}

export async function getAdminEquipmentModels(brandId: string, query = "", page = 1): Promise<EquipmentCatalogResult> {
  if (!isCatalogId(brandId)) return failure("Selecciona una marca válida del catálogo.");
  return searchOptions(query, page, brandId);
}
