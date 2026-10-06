import {
  getEmployeeAuditModule,
  type EmployeeAuditModule,
} from "@/features/admin/employees/lib/employee-audit-catalog";
import {
  EMPLOYEE_AUDIT_PAGE_SIZE,
  type ResolvedEmployeeDetailFilters,
} from "@/features/admin/employees/lib/resolve-employee-detail-filters";
import { createClient } from "@/lib/supabase/server";

export type EmployeeAuditItem = {
  id: string;
  action: string;
  module: EmployeeAuditModule | null;
  folioId: string;
  folio: string;
  detail: string;
  createdAt: string;
};

export type EmployeeAuditResult = {
  items: EmployeeAuditItem[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
};

const uuidPattern =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function escapeLikePattern(value: string) {
  return value.replace(/[\\%_]/g, "\\$&");
}

export async function getEmployeeAudit(
  employeeId: string,
  filters: ResolvedEmployeeDetailFilters,
): Promise<EmployeeAuditResult> {
  const emptyResult: EmployeeAuditResult = {
    items: [],
    total: 0,
    page: filters.auditPage,
    pageSize: EMPLOYEE_AUDIT_PAGE_SIZE,
    totalPages: 0,
  };

  if (!uuidPattern.test(employeeId)) {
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

  const rangeFrom = (filters.auditPage - 1) * EMPLOYEE_AUDIT_PAGE_SIZE;

  const rangeTo = rangeFrom + EMPLOYEE_AUDIT_PAGE_SIZE - 1;

  let auditQuery = supabase
    .from("auditorias_empleados")
    .select("id, accion, folio_id, detalle, creado_en", {
      count: "exact",
    })
    .eq("empleado_id", employeeId)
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
      `No fue posible consultar la auditoría del empleado: ${auditError.message}`,
    );
  }

  const total = count ?? 0;

  if (auditRows.length === 0) {
    return {
      ...emptyResult,
      total,
      totalPages: Math.ceil(total / EMPLOYEE_AUDIT_PAGE_SIZE),
    };
  }

  const folioIds = [...new Set(auditRows.map((audit) => audit.folio_id))];

  const { data: folios, error: foliosError } = await supabase
    .from("folios")
    .select("id, folio")
    .in("id", folioIds);

  if (foliosError) {
    throw new Error(
      `No fue posible consultar los folios de la auditoría: ${foliosError.message}`,
    );
  }

  const folioById = new Map(folios.map((folio) => [folio.id, folio.folio]));

  const items = auditRows.map(
    (audit): EmployeeAuditItem => ({
      id: audit.id,
      action: audit.accion,
      module: getEmployeeAuditModule(audit.accion),
      folioId: audit.folio_id,
      folio: folioById.get(audit.folio_id) ?? "—",
      detail: audit.detalle,
      createdAt: audit.creado_en,
    }),
  );

  return {
    items,
    total,
    page: filters.auditPage,
    pageSize: EMPLOYEE_AUDIT_PAGE_SIZE,
    totalPages: Math.ceil(total / EMPLOYEE_AUDIT_PAGE_SIZE),
  };
}
