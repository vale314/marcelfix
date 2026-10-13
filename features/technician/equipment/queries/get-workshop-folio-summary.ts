import "server-only";

import {
  getFolioPaymentSummary,
  getFolioRepairPrice,
  type FolioEstimateRow,
  type FolioPaymentRow,
  type FolioQuotationRow,
  type RepairState,
} from "@/features/employee/repairs/lib/folio-summary";
import { getWorkshopSession } from "@/features/technician/auth/queries/get-workshop-session";
import type {
  WorkshopFolioRepair,
  WorkshopFolioSummaryResult,
} from "@/features/technician/equipment/lib/folio-summary";
import { createAdminClient } from "@/lib/supabase/admin";
import type { Database } from "@/types/database.types";

type FolioSummaryDatabaseRow = Pick<
  Database["public"]["Tables"]["folios"]["Row"],
  | "id"
  | "folio"
  | "cliente_nombre"
  | "cliente_telefono"
  | "marca"
  | "modelo"
  | "numero_modelo"
  | "capacidad"
  | "color"
  | "imei"
  | "numero_serie"
  | "descripcion_problema"
  | "estado_global"
  | "creado_en"
  | "entregado_en"
> & {
  branch: Pick<
    Database["public"]["Tables"]["sucursales"]["Row"],
    "nombre"
  > | null;
  entry: Array<{
    recibido_en: string | null;
  }>;
  receivedBy: {
    nombre_completo: string;
  } | null;
  deliveredBy: {
    nombre_completo: string;
  } | null;
  payments: FolioPaymentRow[];
  repairs: Array<{
    id: string;
    subfolio: string;
    descripcion_problema: string;
    estado: RepairState;
    actualizado_en: string;
    repairType: {
      nombre: string;
      category: {
        nombre: string;
      } | null;
    } | null;
    quotation: FolioQuotationRow | null;
    estimate: FolioEstimateRow | null;
  }>;
};

const selection = `
  id,
  folio,
  cliente_nombre,
  cliente_telefono,
  marca,
  modelo,
  numero_modelo,
  capacidad,
  color,
  imei,
  numero_serie,
  descripcion_problema,
  estado_global,
  creado_en,
  entregado_en,
  branch:sucursales!sucursal_id (
    nombre
  ),
  entry:traslados!fk_traslados_folio_sucursal (
    recibido_en
  ),
  departure:traslados!fk_traslados_folio_sucursal(),
  receivedBy:empleados!fk_folios_empleado_recepcion (
    nombre_completo
  ),
  deliveredBy:empleados!fk_folios_empleado_entrega (
    nombre_completo
  ),
  payments:pagos!fk_pagos_folio (
    tipo_pago,
    monto
  ),
  repairs:reparaciones!fk_reparaciones_folio (
    id,
    subfolio,
    descripcion_problema,
    estado,
    actualizado_en,
    repairType:tipos_reparacion!fk_reparaciones_tipo (
      nombre,
      category:categorias_reparacion!fk_tipos_reparacion_categoria (
        nombre
      )
    ),
    quotation:cotizaciones!fk_cotizaciones_reparacion (
      monto_refacciones,
      monto_honorarios,
      estado_cotizacion,
      monto_recotizacion,
      estado_recotizacion
    ),
    estimate:estimaciones_ia!fk_estimaciones_ia_reparacion (
      monto_minimo,
      monto_maximo
    )
  )
`;

function failure(): WorkshopFolioSummaryResult {
  return {
    status: "error",
    message:
      "No fue posible consultar el equipo del taller. Inténtalo nuevamente.",
  };
}

export async function getWorkshopFolioSummary(
  folioId: string,
  includeEquipment = false,
): Promise<WorkshopFolioSummaryResult | null> {
  try {
    const session = await getWorkshopSession();

    if (!session) {
      return null;
    }

    if (
      !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
        folioId,
      )
    ) {
      return { status: "not_found" };
    }

    const supabase = createAdminClient();

    const { data: row, error } = await supabase
      .from("folios")
      .select(selection)
      .eq("id", folioId)
      .is("entregado_en", null)
      .eq("entry.direccion", "sucursal_a_taller")
      .not("entry.recibido_en", "is", null)
      .not("entry", "is", null)
      .eq("departure.direccion", "taller_a_sucursal")
      .is("departure", null)
      .order("recibido_en", {
        referencedTable: "entry",
        ascending: false,
      })
      .abortSignal(AbortSignal.timeout(12_000))
      .maybeSingle()
      .overrideTypes<FolioSummaryDatabaseRow, { merge: false }>();

    if (error) {
      console.error(
        "Error al consultar el resumen del equipo del taller:",
        error.code,
      );

      return failure();
    }

    if (!row) {
      return { status: "not_found" };
    }

    const workshopReceivedAt = row.entry?.[0]?.recibido_en;

    if (!workshopReceivedAt) {
      return { status: "not_found" };
    }

    const repairs: WorkshopFolioRepair[] = (row.repairs ?? [])
      .map((repair) => ({
        id: repair.id,
        subfolio: repair.subfolio,
        categoryName: repair.repairType?.category?.nombre ?? "Sin categoría",
        repairTypeName: repair.repairType?.nombre ?? "Reparación",
        problemDescription: repair.descripcion_problema,
        state: repair.estado,
        updatedAt: repair.actualizado_en,
        price: getFolioRepairPrice(repair.quotation, repair.estimate),
      }))
      .sort((a, b) =>
        a.subfolio.localeCompare(b.subfolio, "es", { numeric: true }),
      );

    const brand = row.marca.trim();
    const model = row.modelo.trim();

    const normalizedBrand = brand.toLowerCase();
    const normalizedModel = model.toLowerCase();

    const modelIncludesBrand =
      normalizedModel === normalizedBrand ||
      normalizedModel.startsWith(`${normalizedBrand} `);

    const equipmentName = modelIncludesBrand
      ? model
      : `${brand} ${model}`.trim();

    return {
      status: "success",
      data: {
        id: row.id,
        folio: row.folio,
        branchName: row.branch?.nombre ?? "Sucursal no disponible",
        customerName: row.cliente_nombre,
        customerPhone: row.cliente_telefono,
        equipmentName: equipmentName || "Equipo sin identificar",
        color: row.color,
        imeiLastFour: row.imei?.trim().slice(-4) || null,
        equipment: includeEquipment
          ? {
              brand: row.marca,
              model: row.modelo,
              modelNumber: row.numero_modelo,
              capacity: row.capacidad,
              color: row.color,
              imei: row.imei,
              serialNumber: row.numero_serie,
              description: row.descripcion_problema,
            }
          : null,
        state: row.estado_global,
        receivedBy: row.receivedBy?.nombre_completo ?? null,
        receivedAt: row.creado_en,
        workshopReceivedAt,
        deliveredBy: row.deliveredBy?.nombre_completo ?? null,
        deliveredAt: row.entregado_en,
        repairs,
        payment: getFolioPaymentSummary(repairs, row.payments ?? []),
      },
    };
  } catch {
    console.error(
      "Error interno al consultar el resumen del equipo del taller.",
    );

    return failure();
  }
}
