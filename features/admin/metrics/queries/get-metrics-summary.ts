import type { ResolvedMetricsFilters } from "@/features/admin/metrics/lib/resolve-metrics-filters";
import { createClient } from "@/lib/supabase/server";

export type MetricsActivityPoint = {
  date: string;
  actions: number;
};

export type MetricsSummary = {
  actions: number;
  deliveredFolios: number;
  employeesWithActivity: number;
  branchesWithActivity: number;
  activityByDay: MetricsActivityPoint[];
};

type AuditMetricRow = {
  id: string;
  empleado_id: string;
  sucursal_id: string;
  creado_en: string;
};

type SupabaseClient = Awaited<ReturnType<typeof createClient>>;

const pageSize = 1_000;

const mexicoDateFormatter = new Intl.DateTimeFormat("en-US", {
  timeZone: "America/Mexico_City",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

async function getAllAuditRows(
  supabase: SupabaseClient,
  filters: ResolvedMetricsFilters,
) {
  const rows: AuditMetricRow[] = [];
  let page = 0;

  while (true) {
    const from = page * pageSize;
    const to = from + pageSize - 1;

    let query = supabase
      .from("auditorias_empleados")
      .select("id, empleado_id, sucursal_id, creado_en")
      .gte("creado_en", filters.fromTimestamp)
      .lt("creado_en", filters.toExclusiveTimestamp)
      .order("creado_en", { ascending: true })
      .order("id", { ascending: true })
      .range(from, to);

    if (filters.branchId) {
      query = query.eq("sucursal_id", filters.branchId);
    }

    if (filters.employeeId) {
      query = query.eq("empleado_id", filters.employeeId);
    }

    const { data, error } = await query;

    if (error) {
      throw new Error(
        `No fue posible consultar las auditorías: ${error.message}`,
      );
    }

    rows.push(...data);

    if (data.length < pageSize) {
      break;
    }

    page += 1;
  }

  return rows;
}

async function getDeliveredFoliosCount(
  supabase: SupabaseClient,
  filters: ResolvedMetricsFilters,
) {
  let query = supabase
    .from("folios")
    .select("id", {
      count: "exact",
      head: true,
    })
    .gte("entregado_en", filters.fromTimestamp)
    .lt("entregado_en", filters.toExclusiveTimestamp);

  if (filters.branchId) {
    query = query.eq("sucursal_id", filters.branchId);
  }

  if (filters.employeeId) {
    query = query.eq("entregado_por_empleado_id", filters.employeeId);
  }

  const { count, error } = await query;

  if (error) {
    throw new Error(
      `No fue posible consultar los folios entregados: ${error.message}`,
    );
  }

  return count ?? 0;
}

function getMexicoDate(timestamp: string) {
  const parts = mexicoDateFormatter.formatToParts(new Date(timestamp));

  const year = parts.find((part) => part.type === "year")?.value;
  const month = parts.find((part) => part.type === "month")?.value;
  const day = parts.find((part) => part.type === "day")?.value;

  return `${year}-${month}-${day}`;
}

function buildActivityByDay(
  auditRows: AuditMetricRow[],
  filters: ResolvedMetricsFilters,
): MetricsActivityPoint[] {
  const actionsByDate = new Map<string, number>();

  auditRows.forEach((audit) => {
    const date = getMexicoDate(audit.creado_en);
    const currentActions = actionsByDate.get(date) ?? 0;

    actionsByDate.set(date, currentActions + 1);
  });

  const activity: MetricsActivityPoint[] = [];
  const currentDate = new Date(`${filters.from}T00:00:00Z`);
  const endDate = new Date(`${filters.to}T00:00:00Z`);

  while (currentDate <= endDate) {
    const date = currentDate.toISOString().slice(0, 10);

    activity.push({
      date,
      actions: actionsByDate.get(date) ?? 0,
    });

    currentDate.setUTCDate(currentDate.getUTCDate() + 1);
  }

  return activity;
}

export async function getMetricsSummary(
  filters: ResolvedMetricsFilters,
): Promise<MetricsSummary> {
  const supabase = await createClient();

  const [auditRows, deliveredFolios] = await Promise.all([
    getAllAuditRows(supabase, filters),
    getDeliveredFoliosCount(supabase, filters),
  ]);

  const employeeIds = new Set(auditRows.map((audit) => audit.empleado_id));

  const branchIds = new Set(auditRows.map((audit) => audit.sucursal_id));

  return {
    actions: auditRows.length,
    deliveredFolios,
    employeesWithActivity: employeeIds.size,
    branchesWithActivity: branchIds.size,
    activityByDay: buildActivityByDay(auditRows, filters),
  };
}
