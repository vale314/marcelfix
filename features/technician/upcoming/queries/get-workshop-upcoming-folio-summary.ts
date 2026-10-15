import "server-only";

import {
  getFolioPaymentSummary,
  getFolioRepairPrice,
  type EmployeeFolioRepair,
  type FolioEstimateRow,
  type FolioPaymentRow,
  type FolioQuotationRow,
  type RepairState,
} from "@/features/employee/repairs/lib/folio-summary";
import { getTransferEquipmentName } from "@/features/employee/transfers/lib/transfer-presentation";
import { getWorkshopSession } from "@/features/technician/auth/queries/get-workshop-session";
import {
  isWorkshopFolioId,
  workshopUpcomingFolioQuery,
} from "@/features/technician/equipment/lib/workshop-folio-access";
import type { WorkshopUpcomingFolioSummaryResult } from "@/features/technician/upcoming/lib/upcoming-equipment";
import { createAdminClient } from "@/lib/supabase/admin";

type UpcomingFolioDatabaseRow = {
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
  estado_global: "en_transito";
  creado_en: string;
  entregado_en: string | null;
  branch: { nombre: string } | null;
  receivedBy: { nombre_completo: string } | null;
  upcomingEntry: Array<{ id: string; enviado_en: string }>;
  payments: FolioPaymentRow[];
  repairs: Array<{
    id: string;
    subfolio: string;
    descripcion_problema: string;
    estado: RepairState;
    actualizado_en: string;
    repairType: {
      nombre: string;
      category: { nombre: string } | null;
    } | null;
    quotation: FolioQuotationRow | null;
    estimate: FolioEstimateRow | null;
  }>;
};

const selection = `
  id, folio, cliente_nombre, cliente_telefono,
  marca, modelo, numero_modelo, capacidad, color, imei, numero_serie,
  descripcion_problema, estado_global, creado_en, entregado_en,
  branch:sucursales!fk_folios_sucursal (nombre),
  receivedBy:empleados!fk_folios_empleado_recepcion (nombre_completo),
  payments:pagos!fk_pagos_folio (tipo_pago, monto),
  repairs:reparaciones!fk_reparaciones_folio (
    id, subfolio, descripcion_problema, estado, actualizado_en,
    repairType:tipos_reparacion!fk_reparaciones_tipo (
      nombre,
      category:categorias_reparacion!fk_tipos_reparacion_categoria (nombre)
    ),
    quotation:cotizaciones!fk_cotizaciones_reparacion (
      monto_refacciones, monto_honorarios, estado_cotizacion,
      monto_recotizacion, estado_recotizacion
    ),
    estimate:estimaciones_ia!fk_estimaciones_ia_reparacion (
      monto_minimo, monto_maximo
    )
  )
`;

function failure(): WorkshopUpcomingFolioSummaryResult {
  return {
    status: "error",
    message: "No fue posible consultar el equipo en tránsito. Inténtalo nuevamente.",
  };
}

export async function getWorkshopUpcomingFolioSummary(
  folioId: string,
  includeEquipment = false,
): Promise<WorkshopUpcomingFolioSummaryResult | null> {
  try {
    if (!(await getWorkshopSession())) return null;
    if (!isWorkshopFolioId(folioId)) return { status: "not_found" };
    folioId = folioId.toLowerCase();

    const { data: row, error } = await workshopUpcomingFolioQuery(
      createAdminClient(), folioId, selection,
    )
      .abortSignal(AbortSignal.timeout(12_000))
      .maybeSingle()
      .overrideTypes<UpcomingFolioDatabaseRow | null, { merge: false }>();

    if (error) return failure();
    if (!row) return { status: "not_found" };
    if (
      row.id !== folioId || row.estado_global !== "en_transito" ||
      row.entregado_en !== null || row.upcomingEntry.length !== 1
    ) return { status: "not_found" };

    const transfer = row.upcomingEntry[0];
    const repairs: EmployeeFolioRepair[] = (row.repairs ?? [])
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
      .sort((a, b) => a.subfolio.localeCompare(b.subfolio, "es", { numeric: true }));

    return {
      status: "success",
      data: {
        id: row.id,
        folio: row.folio,
        branchName: row.branch?.nombre ?? "Sucursal no disponible",
        customerName: row.cliente_nombre,
        customerPhone: row.cliente_telefono,
        equipmentName: getTransferEquipmentName(row.marca, row.modelo),
        color: row.color,
        imeiLastFour: row.imei?.trim().slice(-4) || null,
        equipment: includeEquipment ? {
          brand: row.marca,
          model: row.modelo,
          modelNumber: row.numero_modelo,
          capacity: row.capacidad,
          color: row.color,
          imei: row.imei,
          serialNumber: row.numero_serie,
          description: row.descripcion_problema,
        } : null,
        state: "en_transito",
        receivedBy: row.receivedBy?.nombre_completo ?? null,
        receivedAt: row.creado_en,
        deliveredBy: null,
        deliveredAt: null,
        repairs,
        payment: getFolioPaymentSummary(repairs, row.payments ?? []),
        transferId: transfer.id,
        sentAt: transfer.enviado_en,
        problemDescription: row.descripcion_problema,
      },
    };
  } catch {
    return failure();
  }
}
