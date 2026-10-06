import {
  isDeliveryMetricAction,
  isReceptionMetricAction,
  isTransferMetricAction,
} from "@/features/admin/employees/lib/employee-audit-catalog";
import type { ResolvedEmployeeDetailFilters } from "@/features/admin/employees/lib/resolve-employee-detail-filters";
import { createClient } from "@/lib/supabase/server";

export type EmployeeOverview = {
  id: string;
  name: string;
  isActive: boolean;
  createdAt: string;
  lastActivityAt: string | null;
  metrics: {
    actions: number;
    foliosWorked: number;
    receptions: number;
    deliveries: number;
    transfers: number;
  };
};

type SupabaseClient = Awaited<ReturnType<typeof createClient>>;

type ActivityRow = {
  id: string;
  accion: string;
  folio_id: string;
};

const uuidPattern =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

const activityPageSize = 1_000;

async function getActivityRows(
  supabase: SupabaseClient,
  employeeId: string,
  filters: ResolvedEmployeeDetailFilters,
) {
  const rows: ActivityRow[] = [];
  let page = 0;

  while (true) {
    const from = page * activityPageSize;
    const to = from + activityPageSize - 1;

    const { data, error } = await supabase
      .from("auditorias_empleados")
      .select("id, accion, folio_id")
      .eq("empleado_id", employeeId)
      .gte("creado_en", filters.fromTimestamp)
      .lt("creado_en", filters.toExclusiveTimestamp)
      .order("creado_en", { ascending: true })
      .order("id", { ascending: true })
      .range(from, to);

    if (error) {
      throw new Error(
        `No fue posible consultar la actividad del empleado: ${error.message}`,
      );
    }

    rows.push(...data);

    if (data.length < activityPageSize) {
      break;
    }

    page += 1;
  }

  return rows;
}

async function getLastActivity(supabase: SupabaseClient, employeeId: string) {
  const { data, error } = await supabase
    .from("auditorias_empleados")
    .select("creado_en")
    .eq("empleado_id", employeeId)
    .order("creado_en", { ascending: false })
    .order("id", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (error) {
    throw new Error(
      `No fue posible consultar la última actividad: ${error.message}`,
    );
  }

  return data?.creado_en ?? null;
}

export async function getEmployeeOverview(
  employeeId: string,
  filters: ResolvedEmployeeDetailFilters,
): Promise<EmployeeOverview | null> {
  if (!uuidPattern.test(employeeId)) {
    return null;
  }

  const supabase = await createClient();

  const [employeeResult, activityRows, lastActivityAt] = await Promise.all([
    supabase
      .from("empleados")
      .select("id, nombre_completo, activo, creado_en")
      .eq("id", employeeId)
      .maybeSingle(),
    getActivityRows(supabase, employeeId, filters),
    getLastActivity(supabase, employeeId),
  ]);

  if (employeeResult.error) {
    throw new Error(
      `No fue posible consultar el empleado: ${employeeResult.error.message}`,
    );
  }

  if (!employeeResult.data) {
    return null;
  }

  const folioIds = new Set(activityRows.map((activity) => activity.folio_id));

  const receptions = activityRows.filter((activity) =>
    isReceptionMetricAction(activity.accion),
  ).length;

  const deliveries = activityRows.filter((activity) =>
    isDeliveryMetricAction(activity.accion),
  ).length;

  const transfers = activityRows.filter((activity) =>
    isTransferMetricAction(activity.accion),
  ).length;

  return {
    id: employeeResult.data.id,
    name: employeeResult.data.nombre_completo,
    isActive: employeeResult.data.activo,
    createdAt: employeeResult.data.creado_en,
    lastActivityAt,
    metrics: {
      actions: activityRows.length,
      foliosWorked: folioIds.size,
      receptions,
      deliveries,
      transfers,
    },
  };
}
