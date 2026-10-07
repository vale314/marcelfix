import type { ResolvedAuditsFilters } from "@/features/admin/audits/lib/resolve-audits-filters";
import {
  buildAuditTargetsOrFilter,
  findAuditTargets,
} from "@/features/admin/audits/queries/find-audit-targets";
import { getTechnicianAuditLabel } from "@/features/admin/technicians/lib/technician-audit-catalog";
import { createClient } from "@/lib/supabase/server";

export type TechnicianAuditListItem = {
  id: string;
  technicianId: string;
  technicianName: string;
  actionCode: string;
  action: string;
  folioId: string;
  folio: string;
  repairId: string | null;
  subfolio: string;
  detail: string;
  createdAt: string;
};

export type TechnicianAuditsResult = {
  items: TechnicianAuditListItem[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
};

export async function getTechnicianAudits(
  filters: ResolvedAuditsFilters,
): Promise<TechnicianAuditsResult> {
  const emptyResult: TechnicianAuditsResult = {
    items: [],
    total: 0,
    page: filters.page,
    pageSize: filters.pageSize,
    totalPages: 0,
  };

  const supabase = await createClient();
  const searchTargets = await findAuditTargets(supabase, filters.search);

  if (
    searchTargets &&
    searchTargets.folioIds.length === 0 &&
    searchTargets.repairIds.length === 0
  ) {
    return emptyResult;
  }

  const rangeFrom = (filters.page - 1) * filters.pageSize;
  const rangeTo = rangeFrom + filters.pageSize - 1;

  let query = supabase
    .from("auditorias_tecnicos")
    .select(
      `
        id,
        tecnico_id,
        accion,
        folio_id,
        reparacion_id,
        detalle,
        creado_en
      `,
      {
        count: "exact",
      },
    )
    .order("creado_en", { ascending: false })
    .order("id", { ascending: false });

  if (filters.actorId) {
    query = query.eq("tecnico_id", filters.actorId);
  }

  if (filters.activity) {
    query = query.eq("accion", filters.activity);
  }

  if (searchTargets) {
    const searchFilter = buildAuditTargetsOrFilter(searchTargets);

    if (!searchFilter) {
      return emptyResult;
    }

    query = query.or(searchFilter);
  }

  const {
    data: auditRows,
    error: auditError,
    count,
  } = await query.range(rangeFrom, rangeTo);

  if (auditError) {
    throw new Error(
      `No fue posible consultar las auditorías de técnicos: ${auditError.message}`,
    );
  }

  const total = count ?? 0;
  const totalPages = Math.ceil(total / filters.pageSize);

  if (auditRows.length === 0) {
    return {
      ...emptyResult,
      total,
      totalPages,
    };
  }

  const technicianIds = [
    ...new Set(auditRows.map((audit) => audit.tecnico_id)),
  ];

  const folioIds = [...new Set(auditRows.map((audit) => audit.folio_id))];

  const repairIds = [
    ...new Set(
      auditRows
        .map((audit) => audit.reparacion_id)
        .filter((repairId): repairId is string => repairId !== null),
    ),
  ];

  const [techniciansResult, foliosResult] = await Promise.all([
    supabase
      .from("tecnicos")
      .select("id, nombre_completo")
      .in("id", technicianIds),
    supabase.from("folios").select("id, folio").in("id", folioIds),
  ]);

  if (techniciansResult.error) {
    throw new Error(
      `No fue posible consultar los técnicos: ${techniciansResult.error.message}`,
    );
  }

  if (foliosResult.error) {
    throw new Error(
      `No fue posible consultar los folios: ${foliosResult.error.message}`,
    );
  }

  const technicianById = new Map(
    techniciansResult.data.map((technician) => [
      technician.id,
      technician.nombre_completo,
    ]),
  );

  const folioById = new Map(
    foliosResult.data.map((folio) => [folio.id, folio.folio]),
  );

  const repairById = new Map<string, string>();

  if (repairIds.length > 0) {
    const { data: repairs, error: repairsError } = await supabase
      .from("reparaciones")
      .select("id, subfolio")
      .in("id", repairIds);

    if (repairsError) {
      throw new Error(
        `No fue posible consultar los subfolios: ${repairsError.message}`,
      );
    }

    repairs.forEach((repair) => {
      repairById.set(repair.id, repair.subfolio);
    });
  }

  return {
    items: auditRows.map(
      (audit): TechnicianAuditListItem => ({
        id: audit.id,
        technicianId: audit.tecnico_id,
        technicianName: technicianById.get(audit.tecnico_id) ?? "—",
        actionCode: audit.accion,
        action: getTechnicianAuditLabel(audit.accion),
        folioId: audit.folio_id,
        folio: folioById.get(audit.folio_id) ?? "—",
        repairId: audit.reparacion_id,
        subfolio: audit.reparacion_id
          ? (repairById.get(audit.reparacion_id) ?? "—")
          : "—",
        detail: audit.detalle,
        createdAt: audit.creado_en,
      }),
    ),
    total,
    page: filters.page,
    pageSize: filters.pageSize,
    totalPages,
  };
}
