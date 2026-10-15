import "server-only";

import { REPAIR_STATES, type RepairState } from "@/features/employee/repairs/lib/folio-summary";
import type { RepairListFilterInput } from "@/features/employee/repairs/lib/repair-list";
import { getWorkshopSession } from "@/features/technician/auth/queries/get-workshop-session";
import {
  WORKSHOP_RECEIVING_PAGE_SIZE,
  normalizeWorkshopReceivingFilters,
  normalizeWorkshopScannedFolio,
  type WorkshopIncomingEquipment,
  type WorkshopIncomingEquipmentResult,
  type WorkshopIncomingLookupResult,
  type WorkshopReceivingFilters,
} from "@/features/technician/receiving/lib/workshop-receiving";
import { createAdminClient } from "@/lib/supabase/admin";

type IncomingDatabaseRow = {
  id: string;
  folio_id: string;
  sucursal_id: string;
  enviado_en: string;
  folio: {
    id: string;
    folio: string;
    sucursal_id: string;
    cliente_nombre: string;
    cliente_telefono: string;
    marca: string;
    modelo: string;
    descripcion_problema: string;
    branch: { nombre: string } | null;
    repairs: Array<{
      id: string;
      subfolio: string;
      descripcion_problema: string;
      estado: RepairState;
      repairType: { nombre: string } | null;
    }>;
  } | null;
};

const selection = `
  id, folio_id, sucursal_id, enviado_en,
  folio:folios!fk_traslados_folio_sucursal!inner (
    id, folio, sucursal_id, cliente_nombre, cliente_telefono,
    marca, modelo, descripcion_problema,
    branch:sucursales!fk_folios_sucursal (nombre),
    repairs:reparaciones!fk_reparaciones_folio (
      id, subfolio, descripcion_problema, estado,
      repairType:tipos_reparacion!fk_reparaciones_tipo (nombre)
    ),
    returnTrip:traslados!fk_traslados_folio_sucursal ()
  )
`;

function pendingQuery(supabase: ReturnType<typeof createAdminClient>) {
  return supabase
    .from("traslados")
    .select(selection, { count: "exact" })
    .eq("direccion", "sucursal_a_taller")
    .is("recibido_en", null)
    .eq("folio.estado_global", "en_transito")
    .is("folio.entregado_en", null)
    .eq("folio.returnTrip.direccion", "taller_a_sucursal")
    .is("folio.returnTrip", null);
}

function searchFilter(search: string) {
  if (!search) return null;
  const digits = search.replace(/\D/g, "");
  const phone = /^[+\d\s().-]+$/.test(search) && digits.length >= 6;
  const words = phone ? [digits] : search.split(" ");
  const terms = words.length <= 6 ? words : [search];
  const columns = ["folio", "cliente_nombre", "cliente_telefono", "imei", "marca", "modelo"];
  const groups = terms.map((term) => {
    const pattern = JSON.stringify(`%${term.replace(/[\\%_]/g, "\\$&")}%`);
    return columns.map((column) => `${column}.ilike.${pattern}`).join(",");
  });
  return groups.length === 1
    ? groups[0]
    : `and(${groups.map((group) => `or(${group})`).join(",")})`;
}

function mapEquipment(row: IncomingDatabaseRow): WorkshopIncomingEquipment {
  const folio = row.folio;
  if (!folio || !folio.branch || folio.id !== row.folio_id || folio.sucursal_id !== row.sucursal_id) {
    throw new Error("Datos incompletos del envío al taller.");
  }
  return {
    transferId: row.id,
    folioId: folio.id,
    folio: folio.folio,
    branchId: row.sucursal_id,
    branchName: folio.branch.nombre,
    customerName: folio.cliente_nombre,
    customerPhone: folio.cliente_telefono,
    brand: folio.marca,
    model: folio.modelo,
    problemDescription: folio.descripcion_problema,
    sentAt: row.enviado_en,
    repairs: folio.repairs.map((repair) => {
      if (!repair.repairType || !Object.hasOwn(REPAIR_STATES, repair.estado)) {
        throw new Error("Datos incompletos de la reparación.");
      }
      return {
        id: repair.id,
        subfolio: repair.subfolio,
        repairTypeName: repair.repairType.nombre,
        problemDescription: repair.descripcion_problema,
        state: repair.estado,
      };
    }).sort((a, b) => a.subfolio.localeCompare(b.subfolio, "es", { numeric: true })),
  };
}

function failure(filters: WorkshopReceivingFilters): WorkshopIncomingEquipmentResult {
  return {
    status: "error",
    filters,
    message: "No fue posible consultar los equipos por recibir. Inténtalo nuevamente.",
  };
}

export async function getWorkshopIncomingEquipment(
  input: RepairListFilterInput = {},
): Promise<WorkshopIncomingEquipmentResult | null> {
  const filters = normalizeWorkshopReceivingFilters(input);
  try {
    if (!(await getWorkshopSession())) return null;
    const supabase = createAdminClient();
    const filter = searchFilter(filters.search);

    function readPage(page: number) {
      let query = pendingQuery(supabase);
      if (filter) query = query.or(filter, { referencedTable: "folio" });
      const from = (page - 1) * WORKSHOP_RECEIVING_PAGE_SIZE;
      return query
        .order("enviado_en", { ascending: filters.sort === "oldest" })
        .order("id", { ascending: true })
        .range(from, from + WORKSHOP_RECEIVING_PAGE_SIZE - 1)
        .abortSignal(AbortSignal.timeout(12_000))
        .overrideTypes<IncomingDatabaseRow[], { merge: false }>();
    }

    let page = filters.page;
    let result = await readPage(page);
    for (let attempt = 0; attempt < 3; attempt++) {
      if (result.error?.code === "PGRST103" && page > 1) {
        page = 1;
        result = await readPage(page);
        continue;
      }
      if (result.error || result.count === null || result.data === null) return failure(filters);
      const total = result.count;
      const pageCount = Math.max(1, Math.ceil(total / WORKSHOP_RECEIVING_PAGE_SIZE));
      const adjustedPage = Math.min(filters.page, pageCount);
      if (adjustedPage !== page) {
        page = adjustedPage;
        result = await readPage(page);
        continue;
      }
      return {
        status: "success",
        filters: { ...filters, page },
        items: result.data.map(mapEquipment),
        total,
        pageCount,
      };
    }
    return failure(filters);
  } catch {
    return failure(filters);
  }
}

export async function getWorkshopIncomingEquipmentByFolio(
  value: unknown,
): Promise<WorkshopIncomingLookupResult> {
  try {
    if (!(await getWorkshopSession())) {
      return { status: "error", message: "Tu sesión del taller terminó. Vuelve a iniciar sesión.", sessionExpired: true };
    }
    const folio = normalizeWorkshopScannedFolio(value);
    if (!folio) {
      return { status: "error", message: "Ingresa o escanea un folio válido, por ejemplo MF-00001.", sessionExpired: false };
    }
    const { data, error } = await pendingQuery(createAdminClient())
      .eq("folio.folio", folio)
      .abortSignal(AbortSignal.timeout(12_000))
      .maybeSingle()
      .overrideTypes<IncomingDatabaseRow | null, { merge: false }>();
    if (error) throw new Error("Consulta de recepción no disponible.");
    if (!data) {
      return {
        status: "error",
        message: `El folio ${folio} no tiene un envío pendiente de recepción en taller. Actualiza la lista o revisa Equipos si ya fue recibido.`,
        sessionExpired: false,
      };
    }
    return { status: "success", equipment: mapEquipment(data) };
  } catch {
    return { status: "error", message: "No fue posible consultar el folio. Inténtalo nuevamente.", sessionExpired: false };
  }
}
