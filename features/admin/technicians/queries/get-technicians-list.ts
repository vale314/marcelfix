import { resolveMetricsFilters } from "@/features/admin/metrics/lib/resolve-metrics-filters";
import { isRepairedDeviceAction } from "@/features/admin/technicians/lib/technician-audit-catalog";
import type { ResolvedTechniciansFilters } from "@/features/admin/technicians/lib/resolve-technicians-filters";
import { createClient } from "@/lib/supabase/server";

export type TechnicianListItem = {
  id: string;
  name: string;
  isActive: boolean;
  actions: number;
  repairedDevices: number;
  lastActivityAt: string | null;
};

export type TechniciansListResult = {
  items: TechnicianListItem[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
};

type SupabaseClient = Awaited<ReturnType<typeof createClient>>;

type TechnicianAuditRow = {
  id: string;
  tecnico_id: string;
  folio_id: string;
  accion: string;
  creado_en: string;
};

const pageSize = 1_000;

function escapeLikePattern(value: string) {
  return value.replace(/[\\%_]/g, "\\$&");
}

async function getCurrentMonthAuditRows(
  supabase: SupabaseClient,
  technicianIds: string[],
) {
  const month = resolveMetricsFilters({
    periodo: "mes",
  });

  const rows: TechnicianAuditRow[] = [];
  let page = 0;

  while (true) {
    const from = page * pageSize;
    const to = from + pageSize - 1;

    const { data, error } = await supabase
      .from("auditorias_tecnicos")
      .select("id, tecnico_id, folio_id, accion, creado_en")
      .in("tecnico_id", technicianIds)
      .gte("creado_en", month.fromTimestamp)
      .lt("creado_en", month.toExclusiveTimestamp)
      .order("creado_en", { ascending: true })
      .order("id", { ascending: true })
      .range(from, to);

    if (error) {
      throw new Error(
        `No fue posible consultar las auditorías de técnicos: ${error.message}`,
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

async function getLatestActivityByTechnician(
  supabase: SupabaseClient,
  technicianIds: string[],
) {
  const entries = await Promise.all(
    technicianIds.map(async (technicianId) => {
      const { data, error } = await supabase
        .from("auditorias_tecnicos")
        .select("creado_en")
        .eq("tecnico_id", technicianId)
        .order("creado_en", { ascending: false })
        .order("id", { ascending: false })
        .limit(1)
        .maybeSingle();

      if (error) {
        throw new Error(
          `No fue posible consultar la última actividad del técnico: ${error.message}`,
        );
      }

      return [technicianId, data?.creado_en ?? null] as const;
    }),
  );

  return new Map(entries);
}

export async function getTechniciansList(
  filters: ResolvedTechniciansFilters,
): Promise<TechniciansListResult> {
  const supabase = await createClient();

  const from = (filters.page - 1) * filters.pageSize;
  const to = from + filters.pageSize - 1;

  let query = supabase
    .from("tecnicos")
    .select("id, nombre_completo, activo", {
      count: "exact",
    })
    .order("nombre_completo", { ascending: true })
    .range(from, to);

  if (filters.status === "activos") {
    query = query.eq("activo", true);
  }

  if (filters.status === "inactivos") {
    query = query.eq("activo", false);
  }

  if (filters.search) {
    query = query.ilike(
      "nombre_completo",
      `%${escapeLikePattern(filters.search)}%`,
    );
  }

  const { data: technicians, count, error } = await query;

  if (error) {
    throw new Error(`No fue posible consultar los técnicos: ${error.message}`);
  }

  const total = count ?? 0;
  const totalPages = Math.max(1, Math.ceil(total / filters.pageSize));

  if (technicians.length === 0) {
    return {
      items: [],
      total,
      page: filters.page,
      pageSize: filters.pageSize,
      totalPages,
    };
  }

  const technicianIds = technicians.map((technician) => technician.id);

  const [auditRows, latestActivityByTechnician] = await Promise.all([
    getCurrentMonthAuditRows(supabase, technicianIds),
    getLatestActivityByTechnician(supabase, technicianIds),
  ]);

  const actionsByTechnician = new Map<string, number>();
  const repairedFoliosByTechnician = new Map<string, Set<string>>();

  for (const audit of auditRows) {
    actionsByTechnician.set(
      audit.tecnico_id,
      (actionsByTechnician.get(audit.tecnico_id) ?? 0) + 1,
    );

    if (isRepairedDeviceAction(audit.accion)) {
      const repairedFolios =
        repairedFoliosByTechnician.get(audit.tecnico_id) ?? new Set<string>();

      repairedFolios.add(audit.folio_id);
      repairedFoliosByTechnician.set(audit.tecnico_id, repairedFolios);
    }
  }

  return {
    items: technicians.map((technician) => ({
      id: technician.id,
      name: technician.nombre_completo,
      isActive: technician.activo,
      actions: actionsByTechnician.get(technician.id) ?? 0,
      repairedDevices: repairedFoliosByTechnician.get(technician.id)?.size ?? 0,
      lastActivityAt: latestActivityByTechnician.get(technician.id) ?? null,
    })),
    total,
    page: filters.page,
    pageSize: filters.pageSize,
    totalPages,
  };
}
