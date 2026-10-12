export const EMPLOYEE_REPAIRS_PAGE_SIZE = 10;

export const REPAIR_LIST_SORT_OPTIONS = [
  { value: "updated", label: "Última actualización" },
  { value: "newest", label: "Más recientes" },
  { value: "oldest", label: "Más antiguos" },
] as const;

export type RepairListSort = (typeof REPAIR_LIST_SORT_OPTIONS)[number]["value"];

export const GLOBAL_FOLIO_STATES = {
  en_sucursal: {
    label: "En sucursal",
    className: "bg-slate-100 text-slate-600",
  },
  en_transito: {
    label: "En tránsito",
    className: "bg-violet-50 text-violet-700",
  },
  en_reparacion: {
    label: "En reparación",
    className: "bg-blue-50 text-blue-700",
  },
  esperando_cliente: {
    label: "Esperando cliente",
    className: "bg-orange-50 text-orange-700",
  },
  finalizado: {
    label: "Finalizado",
    className: "bg-emerald-50 text-emerald-700",
  },
  listo_para_entregar: {
    label: "Listo para entregar",
    className: "bg-teal-50 text-teal-700",
  },
  entregado: {
    label: "Entregado",
    className: "bg-slate-100 text-slate-600",
  },
} as const;

export type GlobalFolioState = keyof typeof GLOBAL_FOLIO_STATES;

export type RepairListFilters = {
  search: string;
  sort: RepairListSort;
  page: number;
};

export type RepairListFilterInput = {
  search?: string | string[];
  sort?: string | string[];
  page?: string | string[] | number;
};

export type EmployeeRepairListItem = {
  id: string;
  folio: string;
  customerName: string;
  customerPhone: string;
  brand: string;
  model: string;
  categories: string[];
  state: GlobalFolioState;
  updatedAt: string;
};

export type EmployeeRepairListResult =
  | {
      status: "success";
      filters: RepairListFilters;
      items: EmployeeRepairListItem[];
      total: number;
      pageCount: number;
    }
  | {
      status: "error";
      filters: RepairListFilters;
      message: string;
    };

function firstValue(value: string | string[] | number | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

export function normalizeRepairListFilters(
  input: RepairListFilterInput = {},
): RepairListFilters {
  const searchValue = firstValue(input.search);
  const sortValue = firstValue(input.sort);
  const pageValue = Number(firstValue(input.page) ?? 1);

  const search =
    typeof searchValue === "string"
      ? searchValue
          .replace(/[\u0000-\u001f\u007f]/g, " ")
          .trim()
          .replace(/\s+/g, " ")
          .slice(0, 120)
          .trimEnd()
      : "";

  const sort: RepairListSort =
    sortValue === "newest" || sortValue === "oldest" ? sortValue : "updated";

  const page =
    Number.isSafeInteger(pageValue) && pageValue >= 1 && pageValue <= 100_000
      ? pageValue
      : 1;

  return { search, sort, page };
}

export function getRepairListHref(filters: RepairListFilters) {
  const params = new URLSearchParams();

  if (filters.search) {
    params.set("q", filters.search);
  }

  if (filters.sort !== "updated") {
    params.set("sort", filters.sort);
  }

  if (filters.page > 1) {
    params.set("page", String(filters.page));
  }

  const query = params.toString();

  return `/empleado/reparaciones${query ? `?${query}` : ""}`;
}

export function getRepairListPages(page: number, pageCount: number) {
  if (pageCount <= 7) {
    return Array.from({ length: pageCount }, (_, index) => index + 1);
  }

  const pages = new Set([1, pageCount, page - 1, page, page + 1]);

  const sorted = [...pages]
    .filter((value) => value >= 1 && value <= pageCount)
    .sort((a, b) => a - b);

  const result: Array<number | "gap"> = [];

  for (const value of sorted) {
    const previous = result.at(-1);

    if (typeof previous === "number" && value - previous > 1) {
      result.push("gap");
    }

    result.push(value);
  }

  return result;
}
