import { cleanCatalogName } from "@/features/equipment-catalog/lib/equipment-catalog";

export const ADMIN_CATALOG_PATH = "/admin/marcas-modelos";
export const ADMIN_CATALOG_PAGE_SIZE = 20;

export type CatalogTab = "marcas" | "modelos";
export type CatalogStatus = "todos" | "activos" | "inactivos";
export type CatalogSearchParams = Record<string, string | string[] | undefined>;
export type CatalogFilters = {
  tab: CatalogTab;
  search: string;
  brandSearch: string;
  status: CatalogStatus;
  page: number;
};

type CatalogEntry = {
  id: string;
  name: string;
  isActive: boolean;
  updatedAt: string;
};
export type AdminCatalogBrand = CatalogEntry & { kind: "brand"; modelCount: number };
export type AdminCatalogModel = CatalogEntry & {
  kind: "model";
  brandName: string;
  brandIsActive: boolean;
};
export type AdminCatalogEntry = AdminCatalogBrand | AdminCatalogModel;

export type AdminCatalogData = {
  filters: CatalogFilters;
  brandCount: number;
  modelCount: number;
  total: number;
  totalPages: number;
  pageSize: number;
} & (
  | { tab: "marcas"; items: AdminCatalogBrand[] }
  | { tab: "modelos"; items: AdminCatalogModel[] }
);

export function resolveCatalogFilters(params: CatalogSearchParams): CatalogFilters {
  const first = (value: string | string[] | undefined) => Array.isArray(value) ? value[0] : value;
  const tab = first(params.tab) === "modelos" ? "modelos" : "marcas";
  const rawStatus = first(params.estado);
  const rawPage = first(params.pagina) ?? "1";
  const page = /^\d+$/.test(rawPage) && Number.isSafeInteger(Number(rawPage)) &&
    Number(rawPage) >= 1 && Number(rawPage) <= 10_000 ? Number(rawPage) : 1;
  return {
    tab,
    search: cleanCatalogName(first(params.buscar) ?? "").slice(0, 120),
    brandSearch: tab === "modelos" ? cleanCatalogName(first(params.marca) ?? "").slice(0, 120) : "",
    status: rawStatus === "activos" || rawStatus === "inactivos" ? rawStatus : "todos",
    page,
  };
}

export function getCatalogHref(filters: CatalogFilters, overrides: Partial<CatalogFilters> = {}) {
  const value = { ...filters, ...overrides };
  const params = new URLSearchParams({ tab: value.tab });
  if (value.search) params.set("buscar", value.search);
  if (value.tab === "modelos" && value.brandSearch) params.set("marca", value.brandSearch);
  if (value.status !== "todos") params.set("estado", value.status);
  if (value.page > 1) params.set("pagina", String(value.page));
  return `${ADMIN_CATALOG_PATH}?${params.toString()}`;
}
