export type EmployeeStatusFilter = "todos" | "activos" | "inactivos";

export type EmployeesSearchParams = {
  estado?: string | string[];
  buscar?: string | string[];
  pagina?: string | string[];
};

export type ResolvedEmployeesFilters = {
  status: EmployeeStatusFilter;
  search: string;
  page: number;
};

export const EMPLOYEES_PAGE_SIZE = 10;

function getFirstValue(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

export function resolveEmployeesFilters(
  searchParams: EmployeesSearchParams,
): ResolvedEmployeesFilters {
  const rawStatus = getFirstValue(searchParams.estado);
  const rawSearch = getFirstValue(searchParams.buscar);
  const rawPage = getFirstValue(searchParams.pagina);

  const status: EmployeeStatusFilter =
    rawStatus === "activos" || rawStatus === "inactivos" ? rawStatus : "todos";

  const search = (rawSearch ?? "").trim().replace(/\s+/g, " ").slice(0, 100);

  const page =
    rawPage && /^\d+$/.test(rawPage) && Number(rawPage) > 0
      ? Number(rawPage)
      : 1;

  return {
    status,
    search,
    page,
  };
}
