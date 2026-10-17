import "server-only";

import {
  ADMIN_EQUIPMENT_PAGE_SIZE, buildAdminEquipmentSearch, getEquipmentName,
  type AdminEquipmentBranch, type AdminEquipmentFilters, type AdminEquipmentResult,
} from "@/features/admin/equipment/lib/equipment-list";
import { getAdminEquipmentSession } from "@/features/admin/equipment/queries/get-admin-equipment-session";

export async function getAdminEquipment(filters: AdminEquipmentFilters): Promise<AdminEquipmentResult | null> {
  const branches: AdminEquipmentBranch[] = [];
  try {
    const session = await getAdminEquipmentSession();
    if (!session) return null;
    const supabase = session.supabase;
    for (let page = 0; ; page++) {
      const { data, error } = await supabase.from("sucursales").select("id, nombre, activo")
        .order("nombre").order("id").range(page * 1000, page * 1000 + 999)
        .abortSignal(AbortSignal.timeout(12_000));
      if (error || !data) throw new Error("branches_unavailable");
      branches.push(...data.map(row => ({ id: row.id, name: row.nombre, isActive: row.activo })));
      if (data.length < 1000) break;
    }
    if (filters.error) return { status: "error", filters, branches, message: filters.error };
    const search = buildAdminEquipmentSearch(filters.search);
    function readPage(page: number) {
      const from = (page - 1) * ADMIN_EQUIPMENT_PAGE_SIZE;
      let query = supabase.from("folios")
        .select("id, folio, cliente_nombre, cliente_telefono, marca, modelo, estado_global, creado_en, branch:sucursales!fk_folios_sucursal(nombre), repairs:reparaciones!fk_reparaciones_folio(count)", { count: "exact" });
      if (filters.branchId) query = query.eq("sucursal_id", filters.branchId);
      if (filters.state) query = query.eq("estado_global", filters.state);
      if (filters.fromTimestamp) query = query.gte("creado_en", filters.fromTimestamp);
      if (filters.toExclusiveTimestamp) query = query.lt("creado_en", filters.toExclusiveTimestamp);
      if (search) query = query.or(search);
      return query.order("creado_en", { ascending: false }).order("id")
        .range(from, from + ADMIN_EQUIPMENT_PAGE_SIZE - 1).abortSignal(AbortSignal.timeout(12_000));
    }
    let page = filters.page;
    let response = await readPage(page);
    if (page > 1 && (response.error?.code === "PGRST103" || (!response.error && response.data?.length === 0))) {
      page = 1;
      response = await readPage(page);
    }
    const { data, error, count } = response;
    if (error || !data || count === null) throw new Error("folios_unavailable");
    return {
      status: "success", filters: { ...filters, page }, branches, total: count,
      pageCount: Math.max(1, Math.ceil(count / ADMIN_EQUIPMENT_PAGE_SIZE)),
      items: data.map(row => ({
        id: row.id, folio: row.folio, customerName: row.cliente_nombre, customerPhone: row.cliente_telefono,
        equipmentName: getEquipmentName(row.marca, row.modelo), branchName: row.branch?.nombre ?? "Sucursal no disponible",
        repairCount: row.repairs[0]?.count ?? 0, state: row.estado_global, receivedAt: row.creado_en,
      })),
    };
  } catch {
    return { status: "error", filters, branches, message: "No fue posible consultar los equipos. Inténtalo nuevamente." };
  }
}
