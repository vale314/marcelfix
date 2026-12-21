"use server";

import type { SupabaseClient } from "@supabase/supabase-js";
import { getAdminEquipmentSession } from "@/features/admin/equipment/queries/get-admin-equipment-session";
import { getEmployeeSessionBranch } from "@/features/employee/auth/queries/get-employee-session-branch";
import type { RepairState, QuotationState } from "@/features/employee/repairs/lib/folio-summary";
import type { FolioTicketResult } from "@/features/printing/lib/folio-ticket";
import { createAdminClient } from "@/lib/supabase/admin";
import type { Database } from "@/types/database.types";

type TicketRow = {
  folio: string;
  cliente_nombre: string;
  marca: string;
  modelo: string;
  numero_modelo: string | null;
  capacidad: string | null;
  color: string | null;
  imei: string | null;
  numero_serie: string | null;
  descripcion_problema: string;
  creado_en: string;
  branch: { nombre: string } | null;
  receivedBy: { nombre_completo: string } | null;
  inspection: { danos_seleccionados: string[]; observaciones: string | null } | null;
  repairs: Array<{
    subfolio: string;
    descripcion_problema: string;
    estado: RepairState;
    repairType: { nombre: string; category: { nombre: string } | null } | null;
    quotation: { estado_cotizacion: QuotationState; estado_recotizacion: QuotationState | null } | null;
  }>;
};

// Lista explícita: nunca consulta teléfonos, importes, fotos ni seguridad.
const selection = `
  folio, cliente_nombre, marca, modelo, numero_modelo, capacidad, color,
  imei, numero_serie, descripcion_problema, creado_en,
  branch:sucursales!fk_folios_sucursal(nombre),
  receivedBy:empleados!fk_folios_empleado_recepcion(nombre_completo),
  inspection:estados_fisicos_recepcion!fk_estados_fisicos_recepcion_folio(
    danos_seleccionados, observaciones
  ),
  repairs:reparaciones!fk_reparaciones_folio(
    subfolio, descripcion_problema, estado,
    repairType:tipos_reparacion!fk_reparaciones_tipo(
      nombre, category:categorias_reparacion!fk_tipos_reparacion_categoria(nombre)
    ),
    quotation:cotizaciones!fk_cotizaciones_reparacion(estado_cotizacion, estado_recotizacion)
  )
`;

const validId = (value: unknown): value is string =>
  typeof value === "string" &&
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);

function failure(message = "No fue posible consultar el ticket. Inténtalo nuevamente."): FolioTicketResult {
  return { status: "error", message };
}

async function readTicket(
  supabase: SupabaseClient<Database>,
  folioId: string,
  branchId?: string,
): Promise<FolioTicketResult> {
  let query = supabase.from("folios").select(selection).eq("id", folioId);
  // El cliente nunca puede indicar una sucursal diferente a la de su sesión.
  if (branchId) query = query.eq("sucursal_id", branchId);

  const { data: row, error } = await query
    .abortSignal(AbortSignal.timeout(12_000))
    .maybeSingle()
    .overrideTypes<TicketRow, { merge: false }>();

  if (error) {
    console.error("Error al consultar el ticket interno:", error.code);
    return failure();
  }
  if (!row) return failure("El equipo no está disponible para esta sesión.");

  return {
    status: "success",
    data: {
      folio: row.folio,
      branchName: row.branch?.nombre ?? "Sucursal no disponible",
      printedAt: new Date().toISOString(),
      receivedAt: row.creado_en,
      receivedBy: row.receivedBy?.nombre_completo ?? null,
      customerName: row.cliente_nombre,
      equipment: {
        brand: row.marca,
        model: row.modelo,
        modelNumber: row.numero_modelo,
        capacity: row.capacidad,
        color: row.color,
        imei: row.imei,
        serialNumber: row.numero_serie,
      },
      problemDescription: row.descripcion_problema,
      physicalCondition: row.inspection ? {
        damages: row.inspection.danos_seleccionados ?? [],
        observations: row.inspection.observaciones,
      } : null,
      repairs: [...(row.repairs ?? [])]
        .sort((a, b) => a.subfolio.localeCompare(b.subfolio, "es", { numeric: true }))
        .map((repair) => ({
          subfolio: repair.subfolio,
          categoryName: repair.repairType?.category?.nombre ?? "Sin categoría",
          repairTypeName: repair.repairType?.nombre ?? "Reparación",
          problemDescription: repair.descripcion_problema,
          state: repair.estado,
          authorization: repair.quotation?.estado_cotizacion ?? null,
          extraAuthorization: repair.quotation?.estado_recotizacion ?? null,
        })),
    },
  };
}

export async function getEmployeeFolioTicket(folioId: string): Promise<FolioTicketResult> {
  if (!validId(folioId)) return failure("El identificador del equipo no es válido.");
  try {
    const branch = await getEmployeeSessionBranch();
    if (!branch) return failure("La sesión de la sucursal terminó. Vuelve a iniciar sesión.");
    return await readTicket(createAdminClient(), folioId, branch.id);
  } catch {
    console.error("No fue posible preparar el ticket de la sucursal.");
    return failure();
  }
}

export async function getAdminFolioTicket(folioId: string): Promise<FolioTicketResult> {
  if (!validId(folioId)) return failure("El identificador del equipo no es válido.");
  try {
    // Mismo requisito admin + aal2 que la consulta actual del expediente.
    const session = await getAdminEquipmentSession();
    if (!session) return failure("Inicia sesión como administrador y verifica tu código de autenticación.");
    return await readTicket(session.supabase, folioId);
  } catch {
    console.error("No fue posible preparar el ticket administrativo.");
    return failure();
  }
}
