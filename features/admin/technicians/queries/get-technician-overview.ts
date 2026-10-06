import {
  isDeliveredDeviceAction,
  isQuotationAction,
  isRepairedDeviceAction,
} from "@/features/admin/technicians/lib/technician-audit-catalog";
import type { ResolvedTechnicianDetailFilters } from "@/features/admin/technicians/lib/resolve-technician-detail-filters";
import { createClient } from "@/lib/supabase/server";

export type TechnicianOverview = {
  id: string;
  name: string;
  isActive: boolean;
  createdAt: string;
  lastActivityAt: string | null;
  metrics: {
    actions: number;
    repairedDevices: number;
    quotations: number;
    deliveredDevices: number;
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
  technicianId: string,
  filters: ResolvedTechnicianDetailFilters,
) {
  const rows: ActivityRow[] = [];
  let page = 0;

  while (true) {
    const from = page * activityPageSize;
    const to = from + activityPageSize - 1;

    const { data, error } = await supabase
      .from("auditorias_tecnicos")
      .select("id, accion, folio_id")
      .eq("tecnico_id", technicianId)
      .gte("creado_en", filters.fromTimestamp)
      .lt("creado_en", filters.toExclusiveTimestamp)
      .order("creado_en", { ascending: true })
      .order("id", { ascending: true })
      .range(from, to);

    if (error) {
      throw new Error(
        `No fue posible consultar la actividad del técnico: ${error.message}`,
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

async function getLastActivity(supabase: SupabaseClient, technicianId: string) {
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
      `No fue posible consultar la última actividad: ${error.message}`,
    );
  }

  return data?.creado_en ?? null;
}

export async function getTechnicianOverview(
  technicianId: string,
  filters: ResolvedTechnicianDetailFilters,
): Promise<TechnicianOverview | null> {
  if (!uuidPattern.test(technicianId)) {
    return null;
  }

  const supabase = await createClient();

  const [technicianResult, activityRows, lastActivityAt] = await Promise.all([
    supabase
      .from("tecnicos")
      .select("id, nombre_completo, activo, creado_en")
      .eq("id", technicianId)
      .maybeSingle(),
    getActivityRows(supabase, technicianId, filters),
    getLastActivity(supabase, technicianId),
  ]);

  if (technicianResult.error) {
    throw new Error(
      `No fue posible consultar el técnico: ${technicianResult.error.message}`,
    );
  }

  if (!technicianResult.data) {
    return null;
  }

  const repairedFolioIds = new Set(
    activityRows
      .filter((activity) => isRepairedDeviceAction(activity.accion))
      .map((activity) => activity.folio_id),
  );

  const deliveredFolioIds = new Set(
    activityRows
      .filter((activity) => isDeliveredDeviceAction(activity.accion))
      .map((activity) => activity.folio_id),
  );

  const quotations = activityRows.filter((activity) =>
    isQuotationAction(activity.accion),
  ).length;

  return {
    id: technicianResult.data.id,
    name: technicianResult.data.nombre_completo,
    isActive: technicianResult.data.activo,
    createdAt: technicianResult.data.creado_en,
    lastActivityAt,
    metrics: {
      actions: activityRows.length,
      repairedDevices: repairedFolioIds.size,
      quotations,
      deliveredDevices: deliveredFolioIds.size,
    },
  };
}
