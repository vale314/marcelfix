import {
  EMPLOYEES_PAGE_SIZE,
  type ResolvedEmployeesFilters,
} from "@/features/admin/employees/lib/resolve-employees-filters";
import { resolveMetricsFilters } from "@/features/admin/metrics/lib/resolve-metrics-filters";
import { createClient } from "@/lib/supabase/server";

export type EmployeeListItem = {
  id: string;
  name: string;
  isActive: boolean;
  actionsThisMonth: number;
  foliosWorkedThisMonth: number;
  lastActivityAt: string | null;
};

export type EmployeesListResult = {
  employees: EmployeeListItem[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
};

type SupabaseClient = Awaited<ReturnType<typeof createClient>>;

type MonthlyAuditRow = {
  id: string;
  empleado_id: string;
  folio_id: string;
};

const auditPageSize = 1_000;

async function getMonthlyAuditRows(
  supabase: SupabaseClient,
  employeeIds: string[],
  fromTimestamp: string,
  toExclusiveTimestamp: string,
) {
  const rows: MonthlyAuditRow[] = [];
  let page = 0;

  while (true) {
    const from = page * auditPageSize;
    const to = from + auditPageSize - 1;

    const { data, error } = await supabase
      .from("auditorias_empleados")
      .select("id, empleado_id, folio_id")
      .in("empleado_id", employeeIds)
      .gte("creado_en", fromTimestamp)
      .lt("creado_en", toExclusiveTimestamp)
      .order("creado_en", { ascending: true })
      .order("id", { ascending: true })
      .range(from, to);

    if (error) {
      throw new Error(
        `No fue posible consultar la actividad de los empleados: ${error.message}`,
      );
    }

    rows.push(...data);

    if (data.length < auditPageSize) {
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
      `No fue posible consultar la última actividad del empleado: ${error.message}`,
    );
  }

  return data?.creado_en ?? null;
}

export async function getEmployeesList(
  filters: ResolvedEmployeesFilters,
): Promise<EmployeesListResult> {
  const supabase = await createClient();

  const rangeFrom = (filters.page - 1) * EMPLOYEES_PAGE_SIZE;
  const rangeTo = rangeFrom + EMPLOYEES_PAGE_SIZE - 1;

  let query = supabase
    .from("empleados")
    .select("id, nombre_completo, activo", {
      count: "exact",
    })
    .order("nombre_completo", { ascending: true })
    .order("id", { ascending: true });

  if (filters.status === "activos") {
    query = query.eq("activo", true);
  }

  if (filters.status === "inactivos") {
    query = query.eq("activo", false);
  }

  if (filters.search) {
    query = query.ilike("nombre_completo", `%${filters.search}%`);
  }

  const { data, error, count } = await query.range(rangeFrom, rangeTo);

  if (error) {
    throw new Error(`No fue posible consultar los empleados: ${error.message}`);
  }

  const total = count ?? 0;
  const employeeIds = data.map((employee) => employee.id);

  if (employeeIds.length === 0) {
    return {
      employees: [],
      total,
      page: filters.page,
      pageSize: EMPLOYEES_PAGE_SIZE,
      totalPages: Math.ceil(total / EMPLOYEES_PAGE_SIZE),
    };
  }

  const currentMonth = resolveMetricsFilters({
    periodo: "mes",
  });

  const [monthlyAuditRows, lastActivities] = await Promise.all([
    getMonthlyAuditRows(
      supabase,
      employeeIds,
      currentMonth.fromTimestamp,
      currentMonth.toExclusiveTimestamp,
    ),
    Promise.all(
      employeeIds.map(async (employeeId) => ({
        employeeId,
        lastActivityAt: await getLastActivity(supabase, employeeId),
      })),
    ),
  ]);

  const activityByEmployee = new Map<
    string,
    {
      actions: number;
      folioIds: Set<string>;
    }
  >();

  employeeIds.forEach((employeeId) => {
    activityByEmployee.set(employeeId, {
      actions: 0,
      folioIds: new Set<string>(),
    });
  });

  monthlyAuditRows.forEach((audit) => {
    const activity = activityByEmployee.get(audit.empleado_id);

    if (!activity) {
      return;
    }

    activity.actions += 1;
    activity.folioIds.add(audit.folio_id);
  });

  const lastActivityByEmployee = new Map(
    lastActivities.map((activity) => [
      activity.employeeId,
      activity.lastActivityAt,
    ]),
  );

  const employees = data.map((employee): EmployeeListItem => {
    const activity = activityByEmployee.get(employee.id);

    return {
      id: employee.id,
      name: employee.nombre_completo,
      isActive: employee.activo,
      actionsThisMonth: activity?.actions ?? 0,
      foliosWorkedThisMonth: activity?.folioIds.size ?? 0,
      lastActivityAt: lastActivityByEmployee.get(employee.id) ?? null,
    };
  });

  return {
    employees,
    total,
    page: filters.page,
    pageSize: EMPLOYEES_PAGE_SIZE,
    totalPages: Math.ceil(total / EMPLOYEES_PAGE_SIZE),
  };
}
