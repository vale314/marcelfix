import "server-only";

import { getEmployeeSessionBranch } from "@/features/employee/auth/queries/get-employee-session-branch";
import {
  EMPLOYEE_REPAIRS_PAGE_SIZE,
  normalizeRepairListFilters,
  type EmployeeRepairListItem,
  type EmployeeRepairListResult,
  type GlobalFolioState,
  type RepairListFilterInput,
  type RepairListFilters,
} from "@/features/employee/repairs/lib/repair-list";
import { createAdminClient } from "@/lib/supabase/admin";

type FolioDatabaseRow = {
  id: string;
  folio: string;
  cliente_nombre: string;
  cliente_telefono: string;
  marca: string;
  modelo: string;
  estado_global: GlobalFolioState;
  actualizado_en: string;
  repairs: Array<{
    tipo: {
      categoria: {
        nombre: string;
        orden_visual: number;
      } | null;
    } | null;
  }>;
};

const folioSelection = `
  id,
  folio,
  cliente_nombre,
  cliente_telefono,
  marca,
  modelo,
  estado_global,
  actualizado_en,
  repairs:reparaciones!fk_reparaciones_folio (
    tipo:tipos_reparacion!fk_reparaciones_tipo (
      categoria:categorias_reparacion!fk_tipos_reparacion_categoria (
        nombre,
        orden_visual
      )
    )
  )
`;

const searchableColumns = [
  "folio",
  "cliente_nombre",
  "cliente_telefono",
  "imei",
  "marca",
  "modelo",
];

function buildSearchFilter(search: string) {
  if (!search) return null;

  // Los teléfonos se guardan sin espacios, guiones ni paréntesis.
  const digits = search.replace(/\D/g, "");

  const isPhoneSearch = /^[+\d\s().-]+$/.test(search) && digits.length >= 6;

  const words = isPhoneSearch ? [digits] : search.split(" ");
  const terms = words.length <= 6 ? words : [search];

  const groups = terms.map((term) => {
    const pattern = `%${term.replace(/[\\%_]/g, "\\$&")}%`;

    // Un valor entre comillas conserva la búsqueda dentro de su filtro.
    const quotedPattern = JSON.stringify(pattern);

    return searchableColumns
      .map((column) => `${column}.ilike.${quotedPattern}`)
      .join(",");
  });

  return groups.length === 1
    ? groups[0]
    : `and(${groups.map((group) => `or(${group})`).join(",")})`;
}

function mapFolio(row: FolioDatabaseRow): EmployeeRepairListItem {
  const categories = new Map<string, number>();

  for (const repair of row.repairs ?? []) {
    const category = repair.tipo?.categoria;

    if (category) {
      categories.set(category.nombre, category.orden_visual);
    }
  }

  return {
    id: row.id,
    folio: row.folio,
    customerName: row.cliente_nombre,
    customerPhone: row.cliente_telefono,
    brand: row.marca,
    model: row.modelo,
    categories: [...categories]
      .sort((a, b) => a[1] - b[1])
      .map(([name]) => name),
    state: row.estado_global,
    updatedAt: row.actualizado_en,
  };
}

function failure(filters: RepairListFilters): EmployeeRepairListResult {
  return {
    status: "error",
    filters,
    message: "No fue posible consultar los equipos. Inténtalo nuevamente.",
  };
}

export async function getEmployeeRepairs(
  input: RepairListFilterInput = {},
): Promise<EmployeeRepairListResult | null> {
  const filters = normalizeRepairListFilters(input);

  try {
    const branch = await getEmployeeSessionBranch();

    if (!branch) return null;

    const branchId = branch.id;
    const supabase = createAdminClient();
    const searchFilter = buildSearchFilter(filters.search);

    const orderColumn =
      filters.sort === "updated" ? "actualizado_en" : "creado_en";

    const ascending = filters.sort === "oldest";

    function readPage(page: number) {
      const from = (page - 1) * EMPLOYEE_REPAIRS_PAGE_SIZE;

      let query = supabase
        .from("folios")
        .select(folioSelection, { count: "exact" })
        .eq("sucursal_id", branchId);

      if (searchFilter) {
        query = query.or(searchFilter);
      }

      return query
        .order(orderColumn, { ascending })
        .order("id", { ascending: true })
        .range(from, from + EMPLOYEE_REPAIRS_PAGE_SIZE - 1)
        .abortSignal(AbortSignal.timeout(12_000))
        .overrideTypes<FolioDatabaseRow[], { merge: false }>();
    }

    let currentPage = filters.page;
    let firstResult = await readPage(currentPage);

    // Una página fuera del rango puede devolver PGRST103, sin el total.
    if (firstResult.error?.code === "PGRST103" && currentPage > 1) {
      currentPage = 1;
      firstResult = await readPage(currentPage);
    }

    if (firstResult.error || firstResult.count === null) {
      console.error(
        "Error al consultar folios:",
        firstResult.error?.code ?? "SIN_TOTAL",
      );

      return failure(filters);
    }

    let items = firstResult.data ?? [];
    let total = firstResult.count;
    let pageCount = Math.max(1, Math.ceil(total / EMPLOYEE_REPAIRS_PAGE_SIZE));

    const page = Math.min(filters.page, pageCount);

    if (page !== currentPage && total > 0) {
      const adjustedResult = await readPage(page);

      if (adjustedResult.error || adjustedResult.count === null) {
        console.error(
          "Error al consultar la página de folios:",
          adjustedResult.error?.code ?? "SIN_TOTAL",
        );

        return failure(filters);
      }

      items = adjustedResult.data ?? [];
      total = adjustedResult.count;
      pageCount = Math.max(1, Math.ceil(total / EMPLOYEE_REPAIRS_PAGE_SIZE));
    }

    if (page > pageCount) return failure(filters);

    return {
      status: "success",
      filters: { ...filters, page },
      items: items.map(mapFolio),
      total,
      pageCount,
    };
  } catch {
    console.error("Error interno al consultar el listado de folios.");

    return failure(filters);
  }
}
