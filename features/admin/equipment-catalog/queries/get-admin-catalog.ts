import "server-only";

import {
  ADMIN_CATALOG_PAGE_SIZE,
  type AdminCatalogData, type CatalogFilters,
} from "@/features/admin/equipment-catalog/lib/catalog";
import { getAdminCatalogSession } from "@/features/admin/equipment-catalog/queries/get-admin-catalog-session";
import { getCatalogNameKey } from "@/features/equipment-catalog/lib/equipment-catalog";

type AdminCatalogResult =
  | { status: "success"; data: AdminCatalogData }
  | { status: "unauthorized" }
  | { status: "error"; message: string };

function pattern(value: string) {
  return "%" + getCatalogNameKey(value).replace(/[\\%_]/g, "\\$&") + "%";
}

export async function getAdminCatalog(filters: CatalogFilters): Promise<AdminCatalogResult> {
  try {
    const session = await getAdminCatalogSession();
    if (!session) return { status: "unauthorized" };
    const supabase = session.supabase;
    const [brands, models] = await Promise.all([
      supabase.from("marcas_catalogo").select("id", { count: "exact", head: true })
        .abortSignal(AbortSignal.timeout(12_000)),
      supabase.from("modelos_catalogo").select("id", { count: "exact", head: true })
        .abortSignal(AbortSignal.timeout(12_000)),
    ]);
    if (brands.error || models.error || brands.count === null || models.count === null) {
      throw new Error("No fue posible consultar los contadores del catálogo.");
    }
    const from = (filters.page - 1) * ADMIN_CATALOG_PAGE_SIZE;
    const common = {
      filters, brandCount: brands.count, modelCount: models.count,
      pageSize: ADMIN_CATALOG_PAGE_SIZE,
    };
    if (filters.tab === "marcas") {
      let query = supabase.from("marcas_catalogo")
        .select("id, nombre, activo, actualizado_en, models:modelos_catalogo!fk_modelos_catalogo_marca(count)", { count: "exact" })
        .order("nombre_normalizado").order("id").range(from, from + ADMIN_CATALOG_PAGE_SIZE - 1);
      if (filters.search) query = query.ilike("nombre_normalizado", pattern(filters.search));
      if (filters.status !== "todos") query = query.eq("activo", filters.status === "activos");
      const { data, error, count, status } = await query.abortSignal(AbortSignal.timeout(12_000));
      if (filters.page > 1 && (status === 416 || (!error && data?.length === 0))) {
        return getAdminCatalog({ ...filters, page: 1 });
      }
      if (error || !data || count === null) throw new Error(error?.code ?? "invalid_count");
      return { status: "success", data: {
        ...common, tab: "marcas", total: count,
        totalPages: Math.max(1, Math.ceil(count / ADMIN_CATALOG_PAGE_SIZE)),
        items: data.map(row => ({
          kind: "brand", id: row.id, name: row.nombre, isActive: row.activo,
          updatedAt: row.actualizado_en, modelCount: row.models[0]?.count ?? 0,
        })),
      } };
    }

    let query = supabase.from("modelos_catalogo")
      .select("id, nombre, activo, actualizado_en, brand:marcas_catalogo!fk_modelos_catalogo_marca!inner(nombre, activo)", { count: "exact" })
      .order("nombre_normalizado").order("id").range(from, from + ADMIN_CATALOG_PAGE_SIZE - 1);
    if (filters.search) query = query.ilike("nombre_normalizado", pattern(filters.search));
    if (filters.brandSearch) query = query.ilike("brand.nombre_normalizado", pattern(filters.brandSearch));
    if (filters.status !== "todos") query = query.eq("activo", filters.status === "activos");
    const { data, error, count, status } = await query.abortSignal(AbortSignal.timeout(12_000));
    if (filters.page > 1 && (status === 416 || (!error && data?.length === 0))) {
      return getAdminCatalog({ ...filters, page: 1 });
    }
    if (error || !data || count === null) throw new Error(error?.code ?? "invalid_count");
    return { status: "success", data: {
      ...common, tab: "modelos", total: count,
      totalPages: Math.max(1, Math.ceil(count / ADMIN_CATALOG_PAGE_SIZE)),
      items: data.map(row => ({
        kind: "model", id: row.id, name: row.nombre, isActive: row.activo,
        updatedAt: row.actualizado_en, brandName: row.brand.nombre, brandIsActive: row.brand.activo,
      })),
    } };
  } catch {
    return { status: "error", message: "No fue posible consultar el catálogo. Inténtalo nuevamente." };
  }
}
