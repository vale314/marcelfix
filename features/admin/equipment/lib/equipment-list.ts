import { resolveMetricsFilters, type MetricsPeriod } from "@/features/admin/metrics/lib/resolve-metrics-filters";
import { GLOBAL_FOLIO_STATES, normalizeRepairListFilters, type GlobalFolioState } from "@/features/employee/repairs/lib/repair-list";

export const ADMIN_EQUIPMENT_PATH = "/admin/equipos";
export const ADMIN_EQUIPMENT_PAGE_SIZE = 10;
export type AdminEquipmentSearchParams = Record<string, string | string[] | undefined>;
export type AdminEquipmentPeriod = "todas" | MetricsPeriod;
export type AdminEquipmentFilters = {
  search: string;
  page: number;
  period: AdminEquipmentPeriod;
  from: string;
  to: string;
  fromTimestamp: string | null;
  toExclusiveTimestamp: string | null;
  state: GlobalFolioState | "";
  branchId: string | null;
  error: string | null;
};
export type AdminEquipmentItem = {
  id: string;
  folio: string;
  customerName: string;
  customerPhone: string;
  equipmentName: string;
  branchName: string;
  repairCount: number;
  state: GlobalFolioState;
  receivedAt: string;
};
export type AdminEquipmentBranch = { id: string; name: string; isActive: boolean };
export type AdminEquipmentResult =
  | { status: "success"; filters: AdminEquipmentFilters; items: AdminEquipmentItem[]; total: number; pageCount: number; branches: AdminEquipmentBranch[] }
  | { status: "error"; filters: AdminEquipmentFilters; message: string; branches: AdminEquipmentBranch[] };

export function isAdminEquipmentId(value: unknown): value is string {
  return typeof value === "string" && /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
}

function validDate(value: string | undefined): value is string {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value && value < "9999-12-31";
}

export function resolveAdminEquipmentFilters(params: AdminEquipmentSearchParams): AdminEquipmentFilters {
  const first = (value: string | string[] | undefined) => Array.isArray(value) ? value[0] : value;
  const common = normalizeRepairListFilters({ search: params.q, page: params.page });
  const requestedPeriod = first(params.periodo);
  const period = requestedPeriod === "dia" || requestedPeriod === "semana" || requestedPeriod === "mes" || requestedPeriod === "personalizado" ? requestedPeriod : "todas";
  const requestedFrom = first(params.desde);
  const requestedTo = first(params.hasta);
  const rangeValid = validDate(requestedFrom) && validDate(requestedTo) && requestedFrom <= requestedTo;
  const dates = resolveMetricsFilters({ periodo: period === "todas" ? "mes" : period,
    ...(period === "personalizado" && rangeValid ? { desde: requestedFrom, hasta: requestedTo } : {}) });
  const state = first(params.estado);
  const branchId = first(params.sucursal);
  return {
    search: common.search,
    page: common.page,
    period,
    from: period === "personalizado" ? (validDate(requestedFrom) ? requestedFrom : "") : dates.from,
    to: period === "personalizado" ? (validDate(requestedTo) ? requestedTo : "") : dates.to,
    fromTimestamp: period === "todas" ? null : dates.fromTimestamp,
    toExclusiveTimestamp: period === "todas" ? null : dates.toExclusiveTimestamp,
    state: state && Object.prototype.hasOwnProperty.call(GLOBAL_FOLIO_STATES, state) ? state as GlobalFolioState : "",
    branchId: isAdminEquipmentId(branchId) ? branchId : null,
    error: period === "personalizado" && !rangeValid ? "Selecciona un rango de fechas válido; la fecha inicial debe ser anterior o igual a la final." : null,
  };
}

export function getAdminEquipmentHref(filters: AdminEquipmentFilters, page = filters.page) {
  const params = new URLSearchParams();
  if (filters.search) params.set("q", filters.search);
  if (filters.period !== "todas") params.set("periodo", filters.period);
  if (filters.period === "personalizado") { params.set("desde", filters.from); params.set("hasta", filters.to); }
  if (filters.state) params.set("estado", filters.state);
  if (filters.branchId) params.set("sucursal", filters.branchId);
  if (page > 1) params.set("page", String(page));
  const query = params.toString();
  return ADMIN_EQUIPMENT_PATH + (query ? `?${query}` : "");
}

export function getEquipmentName(brand: string, model: string) {
  const cleanBrand = brand.trim();
  const cleanModel = model.trim();
  const normalizedModel = cleanModel.toLowerCase();
  return normalizedModel === cleanBrand.toLowerCase() || normalizedModel.startsWith(`${cleanBrand.toLowerCase()} `)
    ? cleanModel : `${cleanBrand} ${cleanModel}`.trim();
}

export function buildAdminEquipmentSearch(search: string) {
  if (!search) return null;
  const digits = search.replace(/\D/g, "");
  const words = /^[+\d\s().-]+$/.test(search) && digits.length >= 6 ? [digits] : search.split(" ");
  const terms = words.length <= 6 ? words : [search];
  const columns = ["folio", "cliente_nombre", "cliente_telefono", "imei", "marca", "modelo"];
  const groups = terms.map(term => {
    const quotedPattern = JSON.stringify(`%${term.replace(/[\\%_]/g, "\\$&")}%`);
    return columns.map(column => `${column}.ilike.${quotedPattern}`).join(",");
  });
  return groups.length === 1 ? groups[0] : `and(${groups.map(group => `or(${group})`).join(",")})`;
}
