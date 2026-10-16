import "server-only";

import { getEmployeeActionsForModule } from "@/features/admin/audits/lib/audit-filter-catalog";
import type {
  AuditsSearchParams,
  ResolvedAuditsFilters,
} from "@/features/admin/audits/lib/resolve-audits-filters";
import type { AuditActorOption } from "@/features/admin/audits/queries/get-audit-actor-options";
import type { EmployeeAuditsResult } from "@/features/admin/audits/queries/get-employee-audits";
import { getEmployeeAuditModule } from "@/features/admin/employees/lib/employee-audit-catalog";
import { resolveBranchAuditFilters } from "@/features/employee/audits/lib/branch-audit-filters";
import { getEmployeeSessionBranch } from "@/features/employee/auth/queries/get-employee-session-branch";
import { createAdminClient } from "@/lib/supabase/admin";

type AuditRow = {
  id: string;
  empleado_id: string;
  accion: string;
  folio_id: string;
  reparacion_id: string | null;
  detalle: string;
  creado_en: string;
  employee: { nombre_completo: string } | null;
  folio: { folio: string } | null;
  repair: { subfolio: string } | null;
};

type ActorRow = {
  id: string;
  nombre_completo: string;
  activo: boolean;
};

export type BranchEmployeeAuditsResult =
  | {
      status: "success";
      branchName: string;
      filters: ResolvedAuditsFilters;
      actorOptions: AuditActorOption[];
      result: EmployeeAuditsResult;
    }
  | {
      status: "error";
      filters: ResolvedAuditsFilters;
      message: string;
    };

const selection = `
  id, empleado_id, accion, folio_id, reparacion_id, detalle, creado_en,
  employee:empleados!fk_auditorias_empleados_empleado(nombre_completo),
  folio:folios!fk_auditorias_empleados_folio_sucursal(folio),
  repair:reparaciones!fk_auditorias_empleados_reparacion_folio(subfolio),
  folioMatch:folios!fk_auditorias_empleados_folio_sucursal(),
  repairMatch:reparaciones!fk_auditorias_empleados_reparacion_folio()
`;

async function getBranchActors(
  supabase: ReturnType<typeof createAdminClient>,
  branchId: string,
): Promise<AuditActorOption[]> {
  const actors: AuditActorOption[] = [];
  const batchSize = 500;

  // Los empleados son globales. La relación filtra quienes tienen actividad
  // en esta sucursal, incluidos los inactivos con historial.
  for (let from = 0; ; from += batchSize) {
    const { data, error } = await supabase
      .from("empleados")
      .select(`
        id, nombre_completo, activo,
        activity:auditorias_empleados!fk_auditorias_empleados_empleado!inner()
      `)
      .eq("activity.sucursal_id", branchId)
      .order("nombre_completo", { ascending: true })
      .order("id", { ascending: true })
      .range(from, from + batchSize - 1)
      .abortSignal(AbortSignal.timeout(12_000))
      .overrideTypes<ActorRow[], { merge: false }>();

    if (error || data === null) {
      throw new Error("No fue posible consultar los empleados de la auditoría.");
    }

    actors.push(
      ...data.map((actor) => ({
        id: actor.id,
        name: actor.nombre_completo,
        isActive: actor.activo,
      })),
    );

    if (data.length < batchSize) return actors;
  }
}

export async function getBranchEmployeeAudits(
  searchParams: AuditsSearchParams = {},
): Promise<BranchEmployeeAuditsResult | null> {
  let filters = resolveBranchAuditFilters(searchParams);

  function failure(): BranchEmployeeAuditsResult {
    return {
      status: "error",
      filters,
      message:
        "No fue posible consultar la auditoría de tu sucursal. Inténtalo nuevamente.",
    };
  }

  try {
    const branch = await getEmployeeSessionBranch();
    if (!branch) return null;

    const branchId = branch.id;
    const supabase = createAdminClient();
    const actorOptions = await getBranchActors(supabase, branchId);

    // Un empleado ajeno al historial de la sucursal no habilita otro catálogo.
    if (
      filters.actorId &&
      !actorOptions.some((actor) => actor.id === filters.actorId)
    ) {
      filters = { ...filters, actorId: null };
    }

    function readPage(page: number) {
      let query = supabase
        .from("auditorias_empleados")
        .select(selection, { count: "exact" })
        .eq("sucursal_id", branchId);

      if (filters.actorId) {
        query = query.eq("empleado_id", filters.actorId);
      }

      if (filters.activity) {
        query = query.in(
          "accion",
          getEmployeeActionsForModule(filters.activity),
        );
      }

      if (filters.search) {
        const pattern = `%${filters.search.replace(/[\\%_]/g, "\\$&")}%`;

        // Filtrar alias separados conserva el folio y subfolio que se muestran.
        // OR sobre relaciones: PostgREST 14, resource_embedding.html#or-filtering-across-embedded-resources
        query = query
          .ilike("folioMatch.folio", pattern)
          .ilike("repairMatch.subfolio", pattern)
          .or("folioMatch.not.is.null,repairMatch.not.is.null");
      }

      const from = (page - 1) * filters.pageSize;

      return query
        .order("creado_en", { ascending: false })
        .order("id", { ascending: false })
        .range(from, from + filters.pageSize - 1)
        .abortSignal(AbortSignal.timeout(12_000))
        .overrideTypes<AuditRow[], { merge: false }>();
    }

    let page = filters.page;
    let response = await readPage(page);

    for (let attempt = 0; attempt < 3; attempt++) {
      if (response.error?.code === "PGRST103" && page > 1) {
        page = 1;
        response = await readPage(page);
        continue;
      }

      if (
        response.error ||
        response.data === null ||
        response.count === null
      ) {
        return failure();
      }

      const total = response.count;
      const totalPages = Math.ceil(total / filters.pageSize);
      const adjustedPage = Math.min(filters.page, Math.max(1, totalPages));

      if (page !== adjustedPage) {
        page = adjustedPage;
        response = await readPage(page);
        continue;
      }

      return {
        status: "success",
        branchName: branch.name,
        filters: { ...filters, page },
        actorOptions,
        result: {
          items: response.data.map((audit) => {
            const auditModule = getEmployeeAuditModule(audit.accion);

            return {
              id: audit.id,
              employeeId: audit.empleado_id,
              employeeName: audit.employee?.nombre_completo ?? "—",
              action: audit.accion,
              module: typeof auditModule === "string" ? auditModule : null,
              folioId: audit.folio_id,
              folio: audit.folio?.folio ?? "—",
              repairId: audit.reparacion_id,
              subfolio: audit.repair?.subfolio ?? "—",
              detail: audit.detalle,
              createdAt: audit.creado_en,
            };
          }),
          total,
          page,
          pageSize: filters.pageSize,
          totalPages,
        },
      };
    }

    return failure();
  } catch {
    console.error("No fue posible consultar las auditorías de la sucursal.");
    return failure();
  }
}
