import {
  resolveAuditsFilters,
  type AuditsSearchParams,
  type ResolvedAuditsFilters,
} from "@/features/admin/audits/lib/resolve-audits-filters";

export function resolveBranchAuditFilters(
  searchParams: AuditsSearchParams = {},
): ResolvedAuditsFilters {
  // El parámetro `tipo` no habilita la consulta de técnicos en esta interfaz.
  const filters = resolveAuditsFilters({ ...searchParams, tipo: "empleados" });

  return {
    ...filters,
    search: filters.search
      .replace(/[\u0000-\u001f\u007f]/g, " ")
      .replace(/\s+/g, " ")
      .trim(),
    page:
      Number.isSafeInteger(filters.page) && filters.page <= 100_000
        ? filters.page
        : 1,
  };
}
