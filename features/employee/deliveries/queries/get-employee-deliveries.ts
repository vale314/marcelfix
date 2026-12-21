import { loadSales, type Sale } from "@/features/quotations/server/commercial-prices";
import "server-only";

import { getEmployeeSessionBranch } from "@/features/employee/auth/queries/get-employee-session-branch";
import {
  CUSTOMER_DELIVERIES_PAGE_SIZE, normalizeDeliveryFilters,
  type CustomerDeliveryDetailResult, type CustomerDeliveryItem,
  type CustomerDeliveryListResult, type CustomerDeliveryRepair,
  type DeliverySection, type DeliveryTotals, type DeliveryPaymentMethod,
} from "@/features/employee/deliveries/lib/customer-deliveries";
import type { RepairListFilterInput } from "@/features/employee/repairs/lib/repair-list";
import type { FolioQuotationRow, RepairState } from "@/features/employee/repairs/lib/folio-summary";
import { getTransferEquipmentName } from "@/features/employee/transfers/lib/transfer-presentation";
import { createAdminClient } from "@/lib/supabase/admin";

const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
type FinancialRow = {
  total_centavos: number | string; anticipo_centavos: number | string;
  liquidacion_centavos: number | string; pagado_centavos: number | string;
  saldo_centavos: number | string; favor_centavos: number | string;
  precios_confirmados: boolean;
};
type RepairRow = {
  id: string; subfolio: string; descripcion_problema: string; diagnostico: string | null;
  estado: RepairState;
  repairType: { nombre: string; category: { nombre: string; orden_visual: number } | null } | null;
  quotation: FolioQuotationRow | null;
};
type DeliveryRow = Partial<FinancialRow> & {
  id: string; folio: string; sucursal_id: string; cliente_nombre: string; cliente_telefono: string;
  marca: string; modelo: string; actualizado_en: string;
  listo_desde?: string; regreso_enviado_en?: string; traslado_regreso_id?: string;
  descripcion_problema: string; color: string | null; capacidad: string | null; imei: string | null;
  entregado_en: string | null; observaciones_entrega: string | null;
  deliveredBy: { nombre_completo: string } | null;
  repairs: RepairRow[];
  payments: Array<{ id: string; tipo_pago: "anticipo" | "liquidacion"; monto: number | string;
    metodo_pago: DeliveryPaymentMethod; creado_en: string; employee: { nombre_completo: string } | null }>;
};
const financialSelection = `total_centavos, anticipo_centavos, liquidacion_centavos,
  pagado_centavos, saldo_centavos, favor_centavos, precios_confirmados`;
const listSelection = `id, folio, sucursal_id, cliente_nombre, cliente_telefono, marca, modelo,
  repairs:reparaciones!fk_reparaciones_folio (
    repairType:tipos_reparacion!fk_reparaciones_tipo (
      nombre, category:categorias_reparacion!fk_tipos_reparacion_categoria(nombre, orden_visual)
    )
  )`;
const detailSelection = `id, folio, sucursal_id, cliente_nombre, cliente_telefono, marca, modelo,
  actualizado_en, descripcion_problema, color, capacidad, imei, entregado_en, observaciones_entrega,
  deliveredBy:empleados!fk_folios_empleado_entrega(nombre_completo),
  repairs:reparaciones!fk_reparaciones_folio (
    id, subfolio, descripcion_problema, diagnostico, estado,
    repairType:tipos_reparacion!fk_reparaciones_tipo (
      nombre, category:categorias_reparacion!fk_tipos_reparacion_categoria(nombre, orden_visual)
    ),
    quotation:cotizaciones!fk_cotizaciones_reparacion (
      estado_cotizacion, estado_recotizacion
    )
  ),
  payments:pagos!fk_pagos_folio (
    id, tipo_pago, monto, metodo_pago, creado_en,
    employee:empleados!fk_pagos_empleado(nombre_completo)
  )`;

function integer(value: unknown): number {
  if (typeof value !== "number" && (typeof value !== "string" || !/^\d+$/.test(value))) {
    throw new Error("Importe incompleto.");
  }
  const result = Number(value);
  if (!Number.isSafeInteger(result) || result < 0) throw new Error("Importe inválido.");
  return result;
}
function cents(value: number | string) {
  if (typeof value === "string" && !/^\d+(\.\d{1,2})?$/.test(value)) throw new Error("Importe inválido.");
  return integer(Math.round(Number(value) * 100));
}
function totals(row: DeliveryRow): DeliveryTotals {
  if (typeof row.precios_confirmados !== "boolean") throw new Error("Cobro incompleto.");
  return {
    totalCents: integer(row.total_centavos), advanceCents: integer(row.anticipo_centavos),
    settlementCents: integer(row.liquidacion_centavos), paidCents: integer(row.pagado_centavos),
    balanceCents: integer(row.saldo_centavos), creditCents: integer(row.favor_centavos),
    confirmed: row.precios_confirmados,
  };
}
function item(row: DeliveryRow, section: DeliverySection): CustomerDeliveryItem {
  const categories = new Map<string, number>();
  for (const repair of row.repairs ?? []) {
    const category = repair.repairType?.category;
    if (category) categories.set(category.nombre, category.orden_visual);
  }
  const date = section === "delivery" ? row.listo_desde : row.regreso_enviado_en;
  if (!date || !Number.isFinite(Date.parse(date))) throw new Error("Traslado incompleto.");
  return { id: row.id, folio: row.folio, customerName: row.cliente_nombre,
    customerPhone: row.cliente_telefono, equipmentName: getTransferEquipmentName(row.marca, row.modelo),
    categories: [...categories].sort((a,b) => a[1]-b[1]).map(([name]) => name), date,
    totals: section === "delivery" ? totals(row) : null };
}
function repair(row: RepairRow, sale: Sale | undefined): CustomerDeliveryRepair {
  const q = row.quotation;
  const excluded =
    row.estado === "rechazada_por_cliente" || row.estado === "rechazada_por_tecnico";
  if (q && !sale) throw new Error("Venta pendiente de verificar.");
  return {
    id: row.id,
    subfolio: row.subfolio,
    name: row.repairType?.nombre ?? "Reparación",
    categoryName: row.repairType?.category?.nombre ?? "Sin categoría",
    problem: row.descripcion_problema,
    diagnosis: row.diagnostico,
    state: row.estado,
    excluded,
    priceCents: excluded ? 0 : sale?.final != null ? cents(sale.final) : null,
  };
}
function searchFilter(search: string) {
  if (!search) return null;
  const digits = search.replace(/\D/g, "");
  const words = /^[+\d\s().-]+$/.test(search) && digits.length >= 6 ? [digits] : search.split(" ");
  const terms = words.length <= 6 ? words : [search];
  const groups = terms.map(term => {
    const pattern = JSON.stringify(`%${term.replace(/[\\%_]/g, "\\$&")}%`);
    return ["folio", "cliente_nombre", "cliente_telefono", "imei", "marca", "modelo"]
      .map(column => `${column}.ilike.${pattern}`).join(",");
  });
  return groups.length === 1 ? groups[0] : `and(${groups.map(group => `or(${group})`).join(",")})`;
}
function mexicoDayBounds() {
  const date = new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Mexico_City", year: "numeric", month: "2-digit", day: "2-digit",
  }).format(new Date());
  const start = new Date(`${date}T00:00:00-06:00`);
  return { start: start.toISOString(), end: new Date(start.getTime() + 86_400_000).toISOString() };
}

export async function getEmployeeDeliveryList(
  input: RepairListFilterInput = {}, section: DeliverySection = "delivery",
): Promise<CustomerDeliveryListResult | null> {
  const filters = normalizeDeliveryFilters(input);
  const failure = (): CustomerDeliveryListResult => ({ status: "error", section, filters,
    message: "No fue posible consultar los equipos. Inténtalo nuevamente." });
  try {
    const branch = await getEmployeeSessionBranch();
    if (!branch) return null;
    const branchId = branch.id;
    const supabase = createAdminClient();
    const filter = searchFilter(filters.search);
    function base(head = false) {
      let query = section === "delivery"
        ? supabase.from("folios_entregas_sucursal_v1")
          .select(`${listSelection}, listo_desde, ${financialSelection}`, { count: "exact", head })
          .eq("estado_global", "listo_para_entregar")
        : supabase.from("folios_pendientes_recepcion_sucursal_v1")
          .select(`${listSelection}, regreso_enviado_en`, { count: "exact", head });
      query = query.eq("sucursal_id", branchId);
      if (filter) query = query.or(filter);
      return query;
    }
    function readPage(page: number) {
      const from = (page - 1) * CUSTOMER_DELIVERIES_PAGE_SIZE;
      return base().order(filters.sort === "updated" ? "actualizado_en" : section === "delivery" ? "listo_desde" : "regreso_enviado_en",
        { ascending: filters.sort === "oldest" })
        .order("id", { ascending: true }).range(from, from + CUSTOMER_DELIVERIES_PAGE_SIZE - 1)
        .abortSignal(AbortSignal.timeout(12_000)).overrideTypes<DeliveryRow[], { merge: false }>();
    }
    const day = mexicoDayBounds();
    const [pageResult, metrics] = await Promise.all([
      readPage(filters.page),
      section === "delivery" ? Promise.all([
        supabase.from("folios_entregas_sucursal_v1").select("id", { count: "exact", head: true })
          .eq("sucursal_id", branchId).eq("estado_global", "listo_para_entregar").abortSignal(AbortSignal.timeout(12_000)),
        supabase.from("folios_entregas_sucursal_v1").select("id", { count: "exact", head: true })
          .eq("sucursal_id", branchId).eq("estado_global", "entregado").gte("entregado_en", day.start)
          .lt("entregado_en", day.end).abortSignal(AbortSignal.timeout(12_000)),
        supabase.from("folios_entregas_sucursal_v1").select("id", { count: "exact", head: true })
          .eq("sucursal_id", branchId).eq("estado_global", "listo_para_entregar").eq("precios_confirmados", true)
          .gt("saldo_centavos", 0).abortSignal(AbortSignal.timeout(12_000)),
      ]) : Promise.resolve(null),
    ]);
    if (metrics?.some(result => result.error || result.count === null)) return failure();
    let result = pageResult;
    let page = filters.page;
    for (let attempt = 0; attempt < 3; attempt++) {
      if (result.error?.code === "PGRST103" && page > 1) { page = 1; result = await readPage(page); continue; }
      if (result.error || result.count === null || result.data === null) return failure();
      const pageCount = Math.max(1, Math.ceil(result.count / CUSTOMER_DELIVERIES_PAGE_SIZE));
      const adjusted = Math.min(filters.page, pageCount);
      if (adjusted !== page) { page = adjusted; result = await readPage(page); continue; }
      return { status: "success", section, filters: { ...filters, page },
        items: result.data.map(row => item(row, section)), total: result.count, pageCount,
        counts: metrics ? { ready: metrics[0].count!, deliveredToday: metrics[1].count!, unpaid: metrics[2].count! } : null };
    }
    return failure();
  } catch {
    console.error("No fue posible consultar las entregas o recepciones de sucursal.");
    return failure();
  }
}

export async function getEmployeeDeliveryDetail(
  folioId: string, section: DeliverySection = "delivery",
): Promise<CustomerDeliveryDetailResult | null> {
  try {
    const branch = await getEmployeeSessionBranch();
    if (!branch) return null;
    if (!uuidPattern.test(folioId)) return { status: "not_found" };
    const supabase = createAdminClient();
    const query = section === "delivery"
      ? supabase.from("folios_entregas_sucursal_v1").select(`${detailSelection}, listo_desde, ${financialSelection}`)
      : supabase.from("folios_pendientes_recepcion_sucursal_v1").select(`${detailSelection}, regreso_enviado_en, traslado_regreso_id`);
    const { data: pendingRow, error } = await query.eq("id", folioId).eq("sucursal_id", branch.id)
      .abortSignal(AbortSignal.timeout(12_000)).maybeSingle().overrideTypes<DeliveryRow, { merge: false }>();
    if (error) throw new Error("Consulta incompleta.");
    let row = pendingRow;
    let branchReceivedBy: string | null = null;
    let branchReceivedAt: string | null = null;
    if (!row && section === "receipt") {
      // La URL de recepción permanece disponible después de una llegada física.
      // Las recepciones de IA rechazadas sin viajar solo pertenecen a Entregas.
      const arrival = await supabase.from("traslados").select("id")
        .eq("folio_id", folioId).eq("sucursal_id", branch.id)
        .eq("direccion", "taller_a_sucursal").not("recibido_en", "is", null)
        .abortSignal(AbortSignal.timeout(12_000)).maybeSingle();
      if (arrival.error) throw new Error("Recepción incompleta.");
      if (!arrival.data) return { status: "not_found" };
      const received = await supabase.from("folios_entregas_sucursal_v1")
        .select(`${detailSelection}, listo_desde, ${financialSelection}`).eq("id", folioId).eq("sucursal_id", branch.id)
        .abortSignal(AbortSignal.timeout(12_000)).maybeSingle().overrideTypes<DeliveryRow, { merge: false }>();
      if (received.error) throw new Error("Recepción incompleta.");
      row = received.data;
      if (row?.listo_desde) {
        branchReceivedAt = row.listo_desde;
        row.regreso_enviado_en = row.listo_desde;
        const audit = await supabase.from("auditorias_empleados")
          .select("employee:empleados!fk_auditorias_empleados_empleado(nombre_completo)")
          .eq("folio_id", folioId).eq("sucursal_id", branch.id).eq("accion", "Recibió equipo")
          .gte("creado_en", row.listo_desde).order("creado_en", { ascending: false }).limit(1)
          .abortSignal(AbortSignal.timeout(12_000)).maybeSingle()
          .overrideTypes<{ employee: { nombre_completo: string } | null }, { merge: false }>();
        if (audit.error) throw new Error("No fue posible consultar al empleado de recepción.");
        branchReceivedBy = audit.data?.employee?.nombre_completo ?? null;
      }
    }
    if (!row) return { status: "not_found" };
    const sales = await loadSales((row.repairs ?? []).map((r) => r.id));
    const summary = item(row, section);
    return {
      status: "success",
      data: {
        ...summary,
        section,
        branchName: branch.name,
        description: row.descripcion_problema,
        color: row.color,
        capacity: row.capacidad,
        imeiLastFour: row.imei?.trim().slice(-4) || null,
        transferId: section === "receipt" ? (row.traslado_regreso_id ?? null) : null,
        branchReceivedAt,
        branchReceivedBy,
        revision: summary.totals
          ? {
              updatedAt: row.actualizado_en,
              totalCents: summary.totals.totalCents,
              paidCents: summary.totals.paidCents,
              balanceCents: summary.totals.balanceCents,
            }
          : null,
        deliveredAt: row.entregado_en,
        deliveredBy: row.deliveredBy?.nombre_completo ?? null,
        deliveryNotes: row.observaciones_entrega,
        repairs: (row.repairs ?? [])
          .map((r) => repair(r, sales.get(r.id)))
          .sort((a, b) => a.subfolio.localeCompare(b.subfolio, "es", { numeric: true })),
        payments: (row.payments ?? []).map((p) => ({
          id: p.id,
          type: p.tipo_pago,
          cents: cents(p.monto),
          method: p.metodo_pago,
          employee: p.employee?.nombre_completo ?? null,
          date: p.creado_en,
        })),
      },
    };
  } catch {
    console.error("No fue posible consultar el detalle de entrega o recepción.");
    return { status: "error", message: "No fue posible consultar el equipo. Inténtalo nuevamente." };
  }
}

export async function findEmployeeIncomingFolio(folio: string) {
  const branch = await getEmployeeSessionBranch();
  if (!branch) return { status: "session_expired" } as const;
  const { data, error } = await createAdminClient().from("folios_pendientes_recepcion_sucursal_v1")
    .select("id").eq("sucursal_id", branch.id).eq("folio", folio)
    .abortSignal(AbortSignal.timeout(12_000)).maybeSingle();
  if (error) throw new Error("No fue posible identificar el equipo.");
  return data?.id ? { status: "success", folioId: data.id } as const : { status: "not_found" } as const;
}
