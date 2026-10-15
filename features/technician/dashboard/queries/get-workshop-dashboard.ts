import "server-only";

import { GLOBAL_FOLIO_STATES } from "@/features/employee/repairs/lib/repair-list";
import { getTransferEquipmentName } from "@/features/employee/transfers/lib/transfer-presentation";
import { getWorkshopSession } from "@/features/technician/auth/queries/get-workshop-session";
import {
  WORKSHOP_DASHBOARD_RECENT_LIMIT,
  type WorkshopDashboardData,
  type WorkshopDashboardRecentEquipment,
} from "@/features/technician/dashboard/lib/workshop-dashboard";
import { createAdminClient } from "@/lib/supabase/admin";
import type { Database } from "@/types/database.types";

type DashboardFolioRow = Pick<
  Database["public"]["Tables"]["folios"]["Row"],
  "id" | "folio" | "marca" | "modelo" | "estado_global" | "actualizado_en"
> & {
  branch: { nombre: string } | null;
  repairs: Array<{ count: number }>;
};

const presenceSelection = `
  entry:traslados!fk_traslados_folio_sucursal (),
  departure:traslados!fk_traslados_folio_sucursal ()
`;

const recentSelection = `
  id, folio, marca, modelo, estado_global, actualizado_en,
  branch:sucursales!fk_folios_sucursal (nombre),
  repairs:reparaciones!fk_reparaciones_folio (count),
  ${presenceSelection}
`;

function failure(): WorkshopDashboardData {
  return {
    metrics: {
      incoming: null,
      inRepair: null,
      finished: null,
      authorizedRepairs: null,
      pendingQuotationRepairs: null,
    },
    recentEquipment: {
      status: "error",
      message: "No fue posible consultar los equipos recientes. Inténtalo nuevamente.",
    },
  };
}

async function exactCount(
  query: PromiseLike<{ error: unknown; count: number | null }>,
): Promise<number> {
  const { error, count } = await query;

  if (error || count === null || !Number.isSafeInteger(count) || count < 0) {
    throw new Error("Conteo del taller no disponible.");
  }

  return count;
}

function mapRecentEquipment(row: DashboardFolioRow): WorkshopDashboardRecentEquipment {
  const repairCount = row.repairs[0]?.count;

  if (
    !Object.hasOwn(GLOBAL_FOLIO_STATES, row.estado_global) ||
    row.repairs.length !== 1 ||
    !Number.isSafeInteger(repairCount) ||
    repairCount < 0 ||
    !Number.isFinite(Date.parse(row.actualizado_en))
  ) {
    throw new Error("Datos incompletos del equipo reciente.");
  }

  return {
    id: row.id,
    folio: row.folio,
    equipmentName: getTransferEquipmentName(row.marca, row.modelo) || "Equipo sin identificar",
    repairCount,
    state: row.estado_global,
    branchName: row.branch?.nombre ?? "Sucursal no disponible",
    updatedAt: row.actualizado_en,
  };
}

export async function getWorkshopDashboard(): Promise<WorkshopDashboardData | null> {
  try {
    if (!(await getWorkshopSession())) {
      return null;
    }

    const supabase = createAdminClient();
    const signal = AbortSignal.timeout(12_000);

    function presentFolios(selection: string, head = false) {
      return supabase
        .from("folios")
        .select(selection, head ? { count: "exact", head: true } : {})
        .is("entregado_en", null)
        .eq("entry.direccion", "sucursal_a_taller")
        .not("entry.recibido_en", "is", null)
        .not("entry", "is", null)
        .eq("departure.direccion", "taller_a_sucursal")
        .is("departure", null);
    }

    function repairCount(state: "autorizada" | "pendiente_cotizacion") {
      // El recurso principal es reparaciones: un folio puede aportar varios subfolios.
      // El !inner del folio propaga la condición de presencia física al conteo.
      return exactCount(
        supabase
          .from("reparaciones")
          .select(`id, folio:folios!fk_reparaciones_folio!inner (${presenceSelection})`, {
            count: "exact",
            head: true,
          })
          .eq("estado", state)
          .is("folio.entregado_en", null)
          .eq("folio.entry.direccion", "sucursal_a_taller")
          .not("folio.entry.recibido_en", "is", null)
          .not("folio.entry", "is", null)
          .eq("folio.departure.direccion", "taller_a_sucursal")
          .is("folio.departure", null)
          .abortSignal(signal),
      );
    }

    async function recentEquipment() {
      const { data, error } = await presentFolios(recentSelection)
        .order("actualizado_en", { ascending: false })
        .order("id", { ascending: true })
        .limit(WORKSHOP_DASHBOARD_RECENT_LIMIT)
        .abortSignal(signal)
        .overrideTypes<DashboardFolioRow[], { merge: false }>();

      if (error || data === null) {
        throw new Error("Equipos recientes no disponibles.");
      }

      return data.map(mapRecentEquipment);
    }

    // Los conteos no descargan filas ni dependen del tamaño de página de las listas.
    const [incoming, inRepair, finished, authorized, pending, recent] =
      await Promise.allSettled([
        exactCount(
          supabase
            .from("traslados")
            .select(`id, folio:folios!fk_traslados_folio_sucursal!inner (
              returnTrip:traslados!fk_traslados_folio_sucursal ()
            )`, { count: "exact", head: true })
            .eq("direccion", "sucursal_a_taller")
            .is("recibido_en", null)
            .eq("folio.estado_global", "en_transito")
            .is("folio.entregado_en", null)
            .eq("folio.returnTrip.direccion", "taller_a_sucursal")
            .is("folio.returnTrip", null)
            .abortSignal(signal),
        ),
        exactCount(
          presentFolios(`id, ${presenceSelection}`, true)
            .eq("estado_global", "en_reparacion")
            .abortSignal(signal),
        ),
        exactCount(
          // Misma elegibilidad que Entregas, incluidos todos los estados terminales.
          supabase
            .from("folios_pendientes_regreso_sucursal_v1")
            .select("id", { count: "exact", head: true })
            .abortSignal(signal),
        ),
        repairCount("autorizada"),
        repairCount("pendiente_cotizacion"),
        recentEquipment(),
      ]);

    return {
      metrics: {
        incoming: incoming.status === "fulfilled" ? incoming.value : null,
        inRepair: inRepair.status === "fulfilled" ? inRepair.value : null,
        finished: finished.status === "fulfilled" ? finished.value : null,
        authorizedRepairs: authorized.status === "fulfilled" ? authorized.value : null,
        pendingQuotationRepairs: pending.status === "fulfilled" ? pending.value : null,
      },
      recentEquipment: recent.status === "fulfilled"
        ? { status: "success", items: recent.value }
        : failure().recentEquipment,
    };
  } catch {
    console.error("Error interno al consultar el inicio del taller.");
    return failure();
  }
}
