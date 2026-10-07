import { createClient } from "@/lib/supabase/server";

type SupabaseClient = Awaited<ReturnType<typeof createClient>>;

export type AuditSearchTargets = {
  folioIds: string[];
  repairIds: string[];
};

function escapeLikePattern(value: string) {
  return value.replace(/[\\%_]/g, "\\$&");
}

export async function findAuditTargets(
  supabase: SupabaseClient,
  search: string,
): Promise<AuditSearchTargets | null> {
  if (!search) {
    return null;
  }

  const searchPattern = `%${escapeLikePattern(search)}%`;

  const [foliosResult, repairsResult] = await Promise.all([
    supabase.from("folios").select("id").ilike("folio", searchPattern),
    supabase.from("reparaciones").select("id").ilike("subfolio", searchPattern),
  ]);

  if (foliosResult.error) {
    throw new Error(
      `No fue posible buscar los folios: ${foliosResult.error.message}`,
    );
  }

  if (repairsResult.error) {
    throw new Error(
      `No fue posible buscar los subfolios: ${repairsResult.error.message}`,
    );
  }

  return {
    folioIds: foliosResult.data.map((folio) => folio.id),
    repairIds: repairsResult.data.map((repair) => repair.id),
  };
}

export function buildAuditTargetsOrFilter(targets: AuditSearchTargets) {
  const conditions: string[] = [];

  if (targets.folioIds.length > 0) {
    conditions.push(`folio_id.in.(${targets.folioIds.join(",")})`);
  }

  if (targets.repairIds.length > 0) {
    conditions.push(`reparacion_id.in.(${targets.repairIds.join(",")})`);
  }

  return conditions.join(",");
}
