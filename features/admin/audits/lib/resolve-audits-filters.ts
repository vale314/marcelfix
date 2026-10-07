import {
  isEmployeeAuditModule,
  isTechnicianAuditAction,
} from "@/features/admin/audits/lib/audit-filter-catalog";

export type AuditTab = "empleados" | "tecnicos";

export type AuditsSearchParams = Record<string, string | string[] | undefined>;

export type ResolvedAuditsFilters = {
  tab: AuditTab;
  search: string;
  actorId: string | null;
  activity: string;
  page: number;
  pageSize: number;
};

export const AUDITS_PAGE_SIZE = 10;

const uuidPattern =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function getFirstValue(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

export function resolveAuditsFilters(
  searchParams: AuditsSearchParams,
): ResolvedAuditsFilters {
  const tabValue = getFirstValue(searchParams.tipo);

  const tab: AuditTab = tabValue === "tecnicos" ? "tecnicos" : "empleados";

  const search = (getFirstValue(searchParams.buscar) ?? "")
    .trim()
    .replace(/\s+/g, " ")
    .slice(0, 80);

  const actorValue = (getFirstValue(searchParams.persona) ?? "").trim();

  const actorId = uuidPattern.test(actorValue) ? actorValue : null;

  const activityValue = (getFirstValue(searchParams.actividad) ?? "").trim();

  const activity =
    tab === "empleados"
      ? isEmployeeAuditModule(activityValue)
        ? activityValue
        : ""
      : isTechnicianAuditAction(activityValue)
        ? activityValue
        : "";

  const rawPage = getFirstValue(searchParams.pagina);

  const page =
    rawPage && /^\d+$/.test(rawPage) && Number(rawPage) > 0
      ? Number(rawPage)
      : 1;

  return {
    tab,
    search,
    actorId,
    activity,
    page,
    pageSize: AUDITS_PAGE_SIZE,
  };
}
