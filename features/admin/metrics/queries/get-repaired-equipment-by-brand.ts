import "server-only";

import {
  summarizeRepairedEquipmentByBrand,
  type BrandRepairsResult,
  type RepairedEquipmentFolio,
} from "@/features/admin/metrics/lib/brand-repairs";
import type { ResolvedMetricsFilters } from "@/features/admin/metrics/lib/resolve-metrics-filters";
import { createClient } from "@/lib/supabase/server";

const pageSize = 1_000;

function failure(): BrandRepairsResult {
  return {
    status: "error",
    message:
      "No fue posible consultar los equipos reparados por marca. Inténtalo nuevamente.",
  };
}

export async function getRepairedEquipmentByBrand(
  filters: ResolvedMetricsFilters,
): Promise<BrandRepairsResult> {
  try {
    const supabase = await createClient();
    const folios = new Map<string, RepairedEquipmentFolio>();
    let page = 0;

    while (true) {
      const from = page * pageSize;
      const to = from + pageSize - 1;

      // La auditoría conserva la fecha real de finalización del subfolio.
      // El nombre histórico de la marca se toma del folio de recepción.
      let query = supabase
        .from("auditorias_tecnicos")
        .select(
          `
            id,
            folio:folios!fk_auditorias_tecnicos_folio_sucursal!inner (
              id,
              marca
            )
          `,
        )
        .eq("accion", "FINALIZO_REPARACION")
        .not("reparacion_id", "is", null)
        .gte("creado_en", filters.fromTimestamp)
        .lt("creado_en", filters.toExclusiveTimestamp)
        .order("creado_en", { ascending: true })
        .order("id", { ascending: true })
        .range(from, to);

      if (filters.branchId) {
        query = query.eq("sucursal_id", filters.branchId);
      }

      if (filters.employeeId) {
        query = query.eq(
          "folio.recibido_por_empleado_id",
          filters.employeeId,
        );
      }

      const { data, error } = await query.abortSignal(
        AbortSignal.timeout(12_000),
      );

      if (error) {
        console.error(
          "Error al consultar los equipos reparados por marca:",
          error.code,
        );

        return failure();
      }

      const rows = data ?? [];

      for (const row of rows) {
        if (row.folio && !folios.has(row.folio.id)) {
          folios.set(row.folio.id, {
            id: row.folio.id,
            brand: row.folio.marca,
          });
        }
      }

      if (rows.length < pageSize) {
        break;
      }

      page += 1;
    }

    return {
      status: "success",
      data: summarizeRepairedEquipmentByBrand(folios.values()),
    };
  } catch {
    console.error(
      "Error interno al consultar los equipos reparados por marca.",
    );

    return failure();
  }
}
