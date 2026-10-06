export type TechniciansStatusFilter = "todos" | "activos" | "inactivos";

export type TechniciansSearchParams = Record<
  string,
  string | string[] | undefined
>;

export type ResolvedTechniciansFilters = {
  status: TechniciansStatusFilter;
  search: string;
  page: number;
  pageSize: number;
};

export const TECHNICIANS_PAGE_SIZE = 10;

const validStatuses = new Set<TechniciansStatusFilter>([
  "todos",
  "activos",
  "inactivos",
]);

function getFirstValue(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

function getValidPage(value: string | undefined) {
  const parsedPage = Number.parseInt(value ?? "", 10);

  if (!Number.isInteger(parsedPage) || parsedPage < 1) {
    return 1;
  }

  return parsedPage;
}

export function resolveTechniciansFilters(
  searchParams: TechniciansSearchParams,
): ResolvedTechniciansFilters {
  const requestedStatus = getFirstValue(searchParams.estado);

  const status =
    requestedStatus &&
    validStatuses.has(requestedStatus as TechniciansStatusFilter)
      ? (requestedStatus as TechniciansStatusFilter)
      : "todos";

  const search = getFirstValue(searchParams.buscar)?.trim() ?? "";
  const page = getValidPage(getFirstValue(searchParams.pagina));

  return {
    status,
    search,
    page,
    pageSize: TECHNICIANS_PAGE_SIZE,
  };
}
