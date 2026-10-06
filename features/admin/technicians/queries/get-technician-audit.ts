import { getTechnicianAuditLabel } from "@/features/admin/technicians/lib/technician-audit-catalog";
import {
  TECHNICIAN_AUDIT_PAGE_SIZE,
  type ResolvedTechnicianDetailFilters,
} from "@/features/admin/technicians/lib/resolve-technician-detail-filters";
import { createClient } from "@/lib/supabase/server";

export type TechnicianAuditItem = {
  id: string;
  action: string;
  folioId: string;
  folio: string;
  repairId: string | null;
  subfolio: string;
  origin: string;
  destination: string;
  detail: string;
  createdAt: string;
};

export type TechnicianAuditResult = {
  items: TechnicianAuditItem[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
};

const uuidPattern =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

const workshopName = "Taller Principal";

function escapeLikePattern(value: string) {
  return value.replace(/[\\%_]/g, "\\$&");
}

function getMovementLocations(action: string, branchName: string) {
  if (action === "RECIBIO_EQUIPO") {
    return {
      origin: branchName,
      destination: workshopName,
    };
  }

  if (action === "ENVIO_EQUIPO") {
    return {
      origin: workshopName,
      destination: branchName,
    };
  }

  return {
    origin: "—",
    destination: "—",
  };
}

export async function getTechnicianAudit(
  technicianId: string,
  filters: ResolvedTechnicianDetailFilters,
): Promise<TechnicianAuditResult> {
  const emptyResult: TechnicianAuditResult = {
    items: [],
    total: 0,
    page: filters.auditPage,
    pageSize: TECHNICIAN_AUDIT_PAGE_SIZE,
    totalPages: 0,
  };

  if (!uuidPattern.test(technicianId)) {
    return emptyResult;
  }

  const supabase = await createClient();
  let matchingFolioIds: string[] | null = null;

  if (filters.auditSearch) {
    const searchPattern = `%${escapeLikePattern(filters.auditSearch)}%`;

    const { data, error } = await supabase
      .from("folios")
      .select("id")
      .ilike("folio", searchPattern);

    if (error) {
      throw new Error(`No fue posible buscar el folio: ${error.message}`);
    }

    matchingFolioIds = data.map((folio) => folio.id);

    if (matchingFolioIds.length === 0) {
      return emptyResult;
    }
  }

  const rangeFrom = (filters.auditPage - 1) * TECHNICIAN_AUDIT_PAGE_SIZE;

  const rangeTo = rangeFrom + TECHNICIAN_AUDIT_PAGE_SIZE - 1;

  let auditQuery = supabase
    .from("auditorias_tecnicos")
    .select(
      "id, accion, folio_id, reparacion_id, sucursal_id, detalle, creado_en",
      {
        count: "exact",
      },
    )
    .eq("tecnico_id", technicianId)
    .order("creado_en", { ascending: false })
    .order("id", { ascending: false });

  if (matchingFolioIds) {
    auditQuery = auditQuery.in("folio_id", matchingFolioIds);
  }

  const {
    data: auditRows,
    error: auditError,
    count,
  } = await auditQuery.range(rangeFrom, rangeTo);

  if (auditError) {
    throw new Error(
      `No fue posible consultar la auditoría del técnico: ${auditError.message}`,
    );
  }

  const total = count ?? 0;

  if (auditRows.length === 0) {
    return {
      ...emptyResult,
      total,
      totalPages: Math.ceil(total / TECHNICIAN_AUDIT_PAGE_SIZE),
    };
  }

  const folioIds = [...new Set(auditRows.map((audit) => audit.folio_id))];

  const repairIds = [
    ...new Set(
      auditRows
        .map((audit) => audit.reparacion_id)
        .filter((repairId): repairId is string => repairId !== null),
    ),
  ];

  const branchIds = [...new Set(auditRows.map((audit) => audit.sucursal_id))];

  const [foliosResult, branchesResult] = await Promise.all([
    supabase.from("folios").select("id, folio").in("id", folioIds),
    supabase.from("sucursales").select("id, nombre").in("id", branchIds),
  ]);

  if (foliosResult.error) {
    throw new Error(
      `No fue posible consultar los folios de la auditoría: ${foliosResult.error.message}`,
    );
  }

  if (branchesResult.error) {
    throw new Error(
      `No fue posible consultar las sucursales de la auditoría: ${branchesResult.error.message}`,
    );
  }

  const folioById = new Map(
    foliosResult.data.map((folio) => [folio.id, folio.folio]),
  );

  const branchById = new Map(
    branchesResult.data.map((branch) => [branch.id, branch.nombre]),
  );

  const repairById = new Map<string, string>();

  if (repairIds.length > 0) {
    const { data: repairs, error: repairsError } = await supabase
      .from("reparaciones")
      .select("id, subfolio")
      .in("id", repairIds);

    if (repairsError) {
      throw new Error(
        `No fue posible consultar los subfolios de la auditoría: ${repairsError.message}`,
      );
    }

    repairs.forEach((repair) => {
      repairById.set(repair.id, repair.subfolio);
    });
  }

  const items = auditRows.map((audit): TechnicianAuditItem => {
    const branchName = branchById.get(audit.sucursal_id) ?? "—";

    const locations = getMovementLocations(audit.accion, branchName);

    return {
      id: audit.id,
      action: getTechnicianAuditLabel(audit.accion),
      folioId: audit.folio_id,
      folio: folioById.get(audit.folio_id) ?? "—",
      repairId: audit.reparacion_id,
      subfolio: audit.reparacion_id
        ? (repairById.get(audit.reparacion_id) ?? "—")
        : "—",
      origin: locations.origin,
      destination: locations.destination,
      detail: audit.detalle,
      createdAt: audit.creado_en,
    };
  });

  return {
    items,
    total,
    page: filters.auditPage,
    pageSize: TECHNICIAN_AUDIT_PAGE_SIZE,
    totalPages: Math.ceil(total / TECHNICIAN_AUDIT_PAGE_SIZE),
  };
}
