import type { ResolvedMetricsFilters } from "@/features/admin/metrics/lib/resolve-metrics-filters";
import { createClient } from "@/lib/supabase/server";

export type EmployeeActivityRow = {
  employeeId: string;
  employeeName: string;
  actions: number;
  workedFolios: number;
  registeredFolios: number;
  deliveredFolios: number;
};

export type BranchActivityRow = {
  branchId: string;
  branchName: string;
  actions: number;
  workedFolios: number;
  registeredFolios: number;
  deliveredFolios: number;
  employeesWithActivity: number;
};

export type PeriodActivity = {
  employees: EmployeeActivityRow[];
  branches: BranchActivityRow[];
};

type AuditRow = {
  empleado_id: string;
  sucursal_id: string;
  folio_id: string;
};

type RegisteredFolioRow = {
  id: string;
  sucursal_id: string;
  recibido_por_empleado_id: string;
};

type DeliveredFolioRow = {
  id: string;
  sucursal_id: string;
  entregado_por_empleado_id: string | null;
};

type PageResult<T> = {
  data: T[] | null;
  error: {
    message: string;
  } | null;
};

type MutableEmployeeActivity = {
  employeeId: string;
  employeeName: string;
  actions: number;
  workedFolioIds: Set<string>;
  registeredFolios: number;
  deliveredFolios: number;
};

type MutableBranchActivity = {
  branchId: string;
  branchName: string;
  actions: number;
  workedFolioIds: Set<string>;
  registeredFolios: number;
  deliveredFolios: number;
  employeeIds: Set<string>;
};

const pageSize = 1_000;

async function collectAllPages<T>(
  description: string,
  getPage: (from: number, to: number) => Promise<PageResult<T>>,
) {
  const rows: T[] = [];
  let page = 0;

  while (true) {
    const from = page * pageSize;
    const to = from + pageSize - 1;
    const { data, error } = await getPage(from, to);

    if (error) {
      throw new Error(
        `No fue posible consultar ${description}: ${error.message}`,
      );
    }

    const pageRows = data ?? [];

    rows.push(...pageRows);

    if (pageRows.length < pageSize) {
      break;
    }

    page += 1;
  }

  return rows;
}

export async function getPeriodActivity(
  filters: ResolvedMetricsFilters,
): Promise<PeriodActivity> {
  const supabase = await createClient();

  const [
    employeesResult,
    branchesResult,
    auditRows,
    registeredFolios,
    deliveredFolios,
  ] = await Promise.all([
    supabase
      .from("empleados")
      .select("id, nombre_completo")
      .order("nombre_completo"),
    supabase.from("sucursales").select("id, nombre").order("nombre"),
    collectAllPages<AuditRow>(
      "las auditorías del periodo",
      async (from, to) =>
        await supabase
          .from("auditorias_empleados")
          .select("empleado_id, sucursal_id, folio_id")
          .gte("creado_en", filters.fromTimestamp)
          .lt("creado_en", filters.toExclusiveTimestamp)
          .order("creado_en", { ascending: true })
          .order("id", { ascending: true })
          .range(from, to),
    ),
    collectAllPages<RegisteredFolioRow>(
      "los folios registrados",
      async (from, to) =>
        await supabase
          .from("folios")
          .select("id, sucursal_id, recibido_por_empleado_id")
          .gte("creado_en", filters.fromTimestamp)
          .lt("creado_en", filters.toExclusiveTimestamp)
          .order("creado_en", { ascending: true })
          .order("id", { ascending: true })
          .range(from, to),
    ),
    collectAllPages<DeliveredFolioRow>(
      "los folios entregados",
      async (from, to) =>
        await supabase
          .from("folios")
          .select("id, sucursal_id, entregado_por_empleado_id")
          .gte("entregado_en", filters.fromTimestamp)
          .lt("entregado_en", filters.toExclusiveTimestamp)
          .order("entregado_en", { ascending: true })
          .order("id", { ascending: true })
          .range(from, to),
    ),
  ]);

  if (employeesResult.error) {
    throw new Error(
      `No fue posible consultar los empleados: ${employeesResult.error.message}`,
    );
  }

  if (branchesResult.error) {
    throw new Error(
      `No fue posible consultar las sucursales: ${branchesResult.error.message}`,
    );
  }

  const employees = new Map<string, MutableEmployeeActivity>(
    employeesResult.data.map((employee) => [
      employee.id,
      {
        employeeId: employee.id,
        employeeName: employee.nombre_completo,
        actions: 0,
        workedFolioIds: new Set<string>(),
        registeredFolios: 0,
        deliveredFolios: 0,
      },
    ]),
  );

  const branches = new Map<string, MutableBranchActivity>(
    branchesResult.data.map((branch) => [
      branch.id,
      {
        branchId: branch.id,
        branchName: branch.nombre,
        actions: 0,
        workedFolioIds: new Set<string>(),
        registeredFolios: 0,
        deliveredFolios: 0,
        employeeIds: new Set<string>(),
      },
    ]),
  );

  auditRows.forEach((audit) => {
    const employee = employees.get(audit.empleado_id);
    const branch = branches.get(audit.sucursal_id);

    if (employee) {
      employee.actions += 1;
      employee.workedFolioIds.add(audit.folio_id);
    }

    if (branch) {
      branch.actions += 1;
      branch.workedFolioIds.add(audit.folio_id);
      branch.employeeIds.add(audit.empleado_id);
    }
  });

  registeredFolios.forEach((folio) => {
    const employee = employees.get(folio.recibido_por_empleado_id);
    const branch = branches.get(folio.sucursal_id);

    if (employee) {
      employee.registeredFolios += 1;
    }

    if (branch) {
      branch.registeredFolios += 1;
    }
  });

  deliveredFolios.forEach((folio) => {
    if (folio.entregado_por_empleado_id) {
      const employee = employees.get(folio.entregado_por_empleado_id);

      if (employee) {
        employee.deliveredFolios += 1;
      }
    }

    const branch = branches.get(folio.sucursal_id);

    if (branch) {
      branch.deliveredFolios += 1;
    }
  });

  const employeeActivity = Array.from(employees.values())
    .filter(
      (employee) =>
        employee.actions > 0 ||
        employee.registeredFolios > 0 ||
        employee.deliveredFolios > 0,
    )
    .map((employee) => ({
      employeeId: employee.employeeId,
      employeeName: employee.employeeName,
      actions: employee.actions,
      workedFolios: employee.workedFolioIds.size,
      registeredFolios: employee.registeredFolios,
      deliveredFolios: employee.deliveredFolios,
    }))
    .sort(
      (first, second) =>
        second.actions - first.actions ||
        first.employeeName.localeCompare(second.employeeName, "es"),
    );

  const branchActivity = Array.from(branches.values())
    .filter(
      (branch) =>
        branch.actions > 0 ||
        branch.registeredFolios > 0 ||
        branch.deliveredFolios > 0,
    )
    .map((branch) => ({
      branchId: branch.branchId,
      branchName: branch.branchName,
      actions: branch.actions,
      workedFolios: branch.workedFolioIds.size,
      registeredFolios: branch.registeredFolios,
      deliveredFolios: branch.deliveredFolios,
      employeesWithActivity: branch.employeeIds.size,
    }))
    .sort(
      (first, second) =>
        second.actions - first.actions ||
        first.branchName.localeCompare(second.branchName, "es"),
    );

  return {
    employees: employeeActivity,
    branches: branchActivity,
  };
}
