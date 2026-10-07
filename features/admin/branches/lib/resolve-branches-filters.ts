export type BranchesStatusFilter = "todas" | "activas" | "inactivas";

export type BranchesSearchParams = Record<
  string,
  string | string[] | undefined
>;

export type ResolvedBranchesFilters = {
  status: BranchesStatusFilter;
  search: string;
  page: number;
  pageSize: number;
};

export const BRANCHES_PAGE_SIZE = 10;

const validStatuses = new Set<BranchesStatusFilter>([
  "todas",
  "activas",
  "inactivas",
]);

function getFirstValue(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

export function resolveBranchesFilters(
  searchParams: BranchesSearchParams,
): ResolvedBranchesFilters {
  const statusValue = getFirstValue(searchParams.estado);

  const status =
    statusValue && validStatuses.has(statusValue as BranchesStatusFilter)
      ? (statusValue as BranchesStatusFilter)
      : "todas";

  const search = (getFirstValue(searchParams.buscar) ?? "")
    .trim()
    .replace(/\s+/g, " ")
    .slice(0, 80);

  const rawPage = getFirstValue(searchParams.pagina);

  const page =
    rawPage && /^\d+$/.test(rawPage) && Number(rawPage) > 0
      ? Number(rawPage)
      : 1;

  return {
    status,
    search,
    page,
    pageSize: BRANCHES_PAGE_SIZE,
  };
}
