import {
  resolveMetricsFilters,
  type MetricsPeriod,
} from "@/features/admin/metrics/lib/resolve-metrics-filters";

export type TechnicianDetailSearchParams = Record<
  string,
  string | string[] | undefined
>;

export type ResolvedTechnicianDetailFilters = {
  period: MetricsPeriod;
  from: string;
  to: string;
  fromTimestamp: string;
  toExclusiveTimestamp: string;
  auditSearch: string;
  auditPage: number;
};

export const TECHNICIAN_AUDIT_PAGE_SIZE = 10;

function getFirstValue(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

export function resolveTechnicianDetailFilters(
  searchParams: TechnicianDetailSearchParams,
): ResolvedTechnicianDetailFilters {
  const metricsFilters = resolveMetricsFilters(searchParams);

  const auditSearch = (getFirstValue(searchParams.folio) ?? "")
    .trim()
    .replace(/\s+/g, " ")
    .slice(0, 50);

  const rawAuditPage = getFirstValue(searchParams.pagina_auditoria);

  const auditPage =
    rawAuditPage && /^\d+$/.test(rawAuditPage) && Number(rawAuditPage) > 0
      ? Number(rawAuditPage)
      : 1;

  return {
    period: metricsFilters.period,
    from: metricsFilters.from,
    to: metricsFilters.to,
    fromTimestamp: metricsFilters.fromTimestamp,
    toExclusiveTimestamp: metricsFilters.toExclusiveTimestamp,
    auditSearch,
    auditPage,
  };
}
