import { loadSales } from "@/features/quotations/server/commercial-prices";
import "server-only";

import { getAdminEquipmentSession } from "@/features/admin/equipment/queries/get-admin-equipment-session";
import {
  getFolioPaymentSummary,
  getCommercialRepairPrice,
  type EmployeeFolioRepair,
  type EmployeeFolioSummary,
  type FolioEstimateRow,
  type FolioPaymentRow,
  type FolioQuotationRow,
  type RepairState,
} from "@/features/employee/repairs/lib/folio-summary";
import { getEquipmentName } from "@/features/admin/equipment/lib/equipment-list";
import type { GlobalFolioState } from "@/features/employee/repairs/lib/repair-list";


type FolioSummaryDatabaseRow = {
  branch: { nombre: string } | null;
  id: string;
  folio: string;
  cliente_nombre: string;
  cliente_telefono: string;
  marca: string;
  modelo: string;
  numero_modelo: string | null;
  capacidad: string | null;
  color: string | null;
  imei: string | null;
  numero_serie: string | null;
  descripcion_problema: string;
  estado_global: GlobalFolioState;
  creado_en: string;
  entregado_en: string | null;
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
    quotation: Pick<
      FolioQuotationRow,
      "estado_cotizacion" | "estado_recotizacion"
    > | null;
    estimate: FolioEstimateRow | null;
  }>;
};

export type AdminFolioSummaryResult =
  | {
      status: "success";
      data: EmployeeFolioSummary;
    }
  | {
      status: "not_found";
    }
  | {
      status: "error";
      message: string;
    };

const selection = `
  branch:sucursales!fk_folios_sucursal(nombre),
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
      estado_cotizacion,
      estado_recotizacion
    ),
    estimate:estimaciones_ia!fk_estimaciones_ia_reparacion (
      monto_minimo,
      monto_maximo
    )
  )
`;

export async function getAdminFolioSummary(
  folioId: string,
  includeEquipment = false,
): Promise<AdminFolioSummaryResult | null> {
  try {
    const session = await getAdminEquipmentSession();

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

    const supabase = session.supabase;

    const { data: row, error } = await supabase
      .from("folios")
      .select(selection)
      .eq("id", folioId)
      .abortSignal(AbortSignal.timeout(12_000))
      .maybeSingle()
      .overrideTypes<FolioSummaryDatabaseRow, { merge: false }>();

    if (error) {
      console.error("Error al consultar el resumen del folio:", error.code);

      return {
        status: "error",
        message: "No fue posible consultar el equipo. Inténtalo nuevamente.",
      };
    }

    if (!row) {
      return { status: "not_found" };
    }

    const sales = await loadSales((row.repairs ?? []).map((item) => item.id));
    const repairs: EmployeeFolioRepair[] = (row.repairs ?? [])
      .map((repair) => ({
        id: repair.id,
        subfolio: repair.subfolio,
        categoryName: repair.repairType?.category?.nombre ?? "Sin categoría",
        repairTypeName: repair.repairType?.nombre ?? "Reparación",
        problemDescription: repair.descripcion_problema,
        state: repair.estado,
        updatedAt: repair.actualizado_en,
        price: getCommercialRepairPrice(
          repair.quotation,
          repair.estimate,
          sales.get(repair.id),
        ),
      }))
      .sort((a, b) => a.subfolio.localeCompare(b.subfolio, "es", { numeric: true }));

    const equipmentName = getEquipmentName(row.marca, row.modelo);

    return {
      status: "success",
      data: {
        id: row.id,
        folio: row.folio,
        branchName: row.branch?.nombre ?? "Sucursal no disponible",
        customerName: row.cliente_nombre,
        customerPhone: row.cliente_telefono,
        equipmentName,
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
        deliveredBy: row.deliveredBy?.nombre_completo ?? null,
        deliveredAt: row.entregado_en,
        repairs,
        payment: getFolioPaymentSummary(repairs, row.payments ?? []),
      },
    };
  } catch {
    console.error("Error interno al consultar el resumen del folio.");

    return {
      status: "error",
      message: "No fue posible consultar el equipo. Inténtalo nuevamente.",
    };
  }
}
