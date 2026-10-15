import "server-only";

import {
  normalizeRepairListFilters,
  type RepairListFilterInput,
  type RepairListFilters,
} from "@/features/employee/repairs/lib/repair-list";
import type { RepairState } from "@/features/employee/repairs/lib/folio-summary";
import { getWorkshopSession } from "@/features/technician/auth/queries/get-workshop-session";
import {
  WORKSHOP_DELIVERIES_PAGE_SIZE,
  type WorkshopDeliveriesResult,
  type WorkshopDeliveryItem,
} from "@/features/technician/deliveries/lib/workshop-deliveries";
import { createAdminClient } from "@/lib/supabase/admin";

type DeliveryDatabaseRow = {
  id: string; folio: string; sucursal_id: string;
  cliente_nombre: string; cliente_telefono: string; marca: string; modelo: string;
  actualizado_en: string;
  branch: { nombre: string } | null;
  entry: Array<{ recibido_en: string | null }>;
  repairs: Array<{ estado: RepairState; actualizado_en: string }>;
};

const selection = `
  id, folio, sucursal_id, cliente_nombre, cliente_telefono, marca, modelo, actualizado_en,
  branch:sucursales!fk_folios_sucursal (nombre),
  entry:traslados!fk_traslados_folio_sucursal (recibido_en),
  repairs:reparaciones!fk_reparaciones_folio (estado, actualizado_en)
`;

function searchFilter(search: string) {
  if (!search) return null;
  const digits = search.replace(/\D/g, "");
  const words = /^[+\d\s().-]+$/.test(search) && digits.length >= 6 ? [digits] : search.split(" ");
  const terms = words.length <= 6 ? words : [search];
  const columns = ["folio", "cliente_nombre", "cliente_telefono", "imei", "marca", "modelo"];
  const groups = terms.map((term) => {
    const pattern = JSON.stringify(`%${term.replace(/[\\%_]/g, "\\$&")}%`);
    return columns.map((column) => `${column}.ilike.${pattern}`).join(",");
  });
  return groups.length === 1 ? groups[0] : `and(${groups.map((group) => `or(${group})`).join(",")})`;
}

function mapEquipment(row: DeliveryDatabaseRow): WorkshopDeliveryItem {
  const receivedAt = row.entry[0]?.recibido_en;
  if (!row.branch || !receivedAt || row.entry.length !== 1 || row.repairs.length === 0 ||
    row.repairs.some((repair) => !["finalizada", "rechazada_por_cliente", "rechazada_por_tecnico"].includes(repair.estado))) {
    throw new Error("El equipo no está disponible para regresar a sucursal.");
  }
  const readyAt = row.repairs.reduce((latest, repair) => {
    if (!Number.isFinite(Date.parse(repair.actualizado_en))) throw new Error("Fecha de cierre inválida.");
    return Date.parse(repair.actualizado_en) > Date.parse(latest) ? repair.actualizado_en : latest;
  }, row.repairs[0].actualizado_en);
  return {
    id: row.id, folio: row.folio, branchId: row.sucursal_id, branchName: row.branch.nombre,
    customerName: row.cliente_nombre, customerPhone: row.cliente_telefono,
    brand: row.marca, model: row.modelo, repairCount: row.repairs.length,
    receivedAt, readyAt, updatedAt: row.actualizado_en,
  };
}

function failure(filters: RepairListFilters): WorkshopDeliveriesResult {
  return { status: "error", filters, message: "No fue posible consultar los equipos listos para enviar. Inténtalo nuevamente." };
}

export async function getWorkshopDeliveries(input: RepairListFilterInput = {}): Promise<WorkshopDeliveriesResult | null> {
  const filters = normalizeRepairListFilters(input);
  try {
    if (!(await getWorkshopSession())) return null;
    const supabase = createAdminClient();
    const filter = searchFilter(filters.search);
    function readPage(page: number) {
      let query = supabase.from("folios_pendientes_regreso_sucursal_v1").select(selection, { count: "exact" })
        .eq("entry.direccion", "sucursal_a_taller").not("entry.recibido_en", "is", null).not("entry", "is", null);
      if (filter) query = query.or(filter);
      const from = (page - 1) * WORKSHOP_DELIVERIES_PAGE_SIZE;
      return query.order(filters.sort === "updated" ? "actualizado_en" : "creado_en", { ascending: filters.sort === "oldest" })
        .order("id", { ascending: true }).range(from, from + WORKSHOP_DELIVERIES_PAGE_SIZE - 1)
        .abortSignal(AbortSignal.timeout(12_000)).overrideTypes<DeliveryDatabaseRow[], { merge: false }>();
    }
    let page = filters.page;
    let result = await readPage(page);
    for (let attempt = 0; attempt < 3; attempt++) {
      if (result.error?.code === "PGRST103" && page > 1) { page = 1; result = await readPage(page); continue; }
      if (result.error || result.data === null || result.count === null) return failure(filters);
      const pageCount = Math.max(1, Math.ceil(result.count / WORKSHOP_DELIVERIES_PAGE_SIZE));
      const adjustedPage = Math.min(filters.page, pageCount);
      if (page !== adjustedPage) { page = adjustedPage; result = await readPage(page); continue; }
      return { status: "success", filters: { ...filters, page }, items: result.data.map(mapEquipment), total: result.count, pageCount };
    }
    return failure(filters);
  } catch { return failure(filters); }
}
