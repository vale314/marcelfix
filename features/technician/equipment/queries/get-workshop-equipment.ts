import "server-only";

import { getWorkshopSession } from "@/features/technician/auth/queries/get-workshop-session";
import {
  WORKSHOP_EQUIPMENT_PAGE_SIZE,
  normalizeWorkshopEquipmentFilters,
  type WorkshopEquipmentFilterInput,
  type WorkshopEquipmentFilters,
  type WorkshopEquipmentListItem,
  type WorkshopEquipmentListResult,
} from "@/features/technician/equipment/lib/equipment-list";
import { createAdminClient } from "@/lib/supabase/admin";
import type { Database } from "@/types/database.types";

type FolioDatabaseRow = Pick<
  Database["public"]["Tables"]["folios"]["Row"],
  "id" | "folio" | "marca" | "modelo" | "estado_global" | "actualizado_en"
>;

const folioSelection = `
  id,
  folio,
  marca,
  modelo,
  estado_global,
  actualizado_en,
  entry:traslados!fk_traslados_folio_sucursal(),
  departure:traslados!fk_traslados_folio_sucursal()
`;

const searchableColumns = ["folio", "marca", "modelo"];

function buildSearchFilter(search: string) {
  if (!search) {
    return null;
  }

  const words = search.split(" ");
  const terms = words.length <= 6 ? words : [search];

  const groups = terms.map((term) => {
    const pattern = `%${term.replace(/[\\%_]/g, "\\$&")}%`;
    const quotedPattern = JSON.stringify(pattern);

    return searchableColumns
      .map((column) => `${column}.ilike.${quotedPattern}`)
      .join(",");
  });

  return groups.length === 1
    ? groups[0]
    : `and(${groups.map((group) => `or(${group})`).join(",")})`;
}

function mapFolio(row: FolioDatabaseRow): WorkshopEquipmentListItem {
  const brand = row.marca.trim();
  const model = row.modelo.trim();

  const normalizedBrand = brand.toLowerCase();
  const normalizedModel = model.toLowerCase();

  const modelIncludesBrand =
    normalizedModel === normalizedBrand ||
    normalizedModel.startsWith(`${normalizedBrand} `);

  const equipmentName = modelIncludesBrand ? model : `${brand} ${model}`.trim();

  return {
    id: row.id,
    folio: row.folio,
    equipmentName: equipmentName || "Equipo sin identificar",
    state: row.estado_global,
    updatedAt: row.actualizado_en,
  };
}

function failure(
  filters: WorkshopEquipmentFilters,
): WorkshopEquipmentListResult {
  return {
    status: "error",
    filters,
    message:
      "No fue posible consultar los equipos del taller. Inténtalo nuevamente.",
  };
}

export async function getWorkshopEquipment(
  input: WorkshopEquipmentFilterInput = {},
): Promise<WorkshopEquipmentListResult | null> {
  const filters = normalizeWorkshopEquipmentFilters(input);

  try {
    const session = await getWorkshopSession();

    if (!session) {
      return null;
    }

    // El cliente privado se utiliza después de validar la sesión del taller.
    const supabase = createAdminClient();
    const searchFilter = buildSearchFilter(filters.search);

    const orderColumn =
      filters.sort === "updated" ? "actualizado_en" : "creado_en";

    const ascending = filters.sort === "oldest";

    function readPage(page: number) {
      const from = (page - 1) * WORKSHOP_EQUIPMENT_PAGE_SIZE;
      const selection = filters.repairState
        ? `${folioSelection}, matchingRepairs:reparaciones!fk_reparaciones_folio ()`
        : folioSelection;

      let query = supabase
        .from("folios")
        .select(selection, { count: "exact" })
        .is("entregado_en", null)
        // Debe existir una llegada confirmada al taller.
        .eq("entry.direccion", "sucursal_a_taller")
        .not("entry.recibido_en", "is", null)
        .not("entry", "is", null)
        // Una salida registrada ya retira el equipo de este listado,
        // aunque la sucursal todavía no haya confirmado su recepción.
        .eq("departure.direccion", "taller_a_sucursal")
        .is("departure", null);

      if (filters.state) {
        query = query.eq("estado_global", filters.state);
      }

      if (filters.repairState) {
        // Filtra folios que tienen al menos un subfolio en este estado.
        // Un equipo sigue ocupando una sola fila, aunque tenga varios coincidentes.
        query = query
          .eq("matchingRepairs.estado", filters.repairState)
          .not("matchingRepairs", "is", null);
      }

      if (searchFilter) {
        query = query.or(searchFilter);
      }

      return query
        .order(orderColumn, { ascending })
        .order("id", { ascending: true })
        .range(from, from + WORKSHOP_EQUIPMENT_PAGE_SIZE - 1)
        .abortSignal(AbortSignal.timeout(12_000))
        .overrideTypes<FolioDatabaseRow[], { merge: false }>();
    }

    let currentPage = filters.page;
    let firstResult = await readPage(currentPage);

    // Una página fuera del rango puede devolver PGRST103 sin el total.
    if (firstResult.error?.code === "PGRST103" && currentPage > 1) {
      currentPage = 1;
      firstResult = await readPage(currentPage);
    }

    if (firstResult.error || firstResult.count === null) {
      console.error(
        "Error al consultar equipos del taller:",
        firstResult.error?.code ?? "SIN_TOTAL",
      );

      return failure(filters);
    }

    let items = firstResult.data ?? [];
    let total = firstResult.count;

    let pageCount = Math.max(
      1,
      Math.ceil(total / WORKSHOP_EQUIPMENT_PAGE_SIZE),
    );

    const page = Math.min(filters.page, pageCount);

    if (page !== currentPage && total > 0) {
      const adjustedResult = await readPage(page);

      if (adjustedResult.error || adjustedResult.count === null) {
        console.error(
          "Error al consultar la página de equipos del taller:",
          adjustedResult.error?.code ?? "SIN_TOTAL",
        );

        return failure(filters);
      }

      items = adjustedResult.data ?? [];
      total = adjustedResult.count;

      pageCount = Math.max(1, Math.ceil(total / WORKSHOP_EQUIPMENT_PAGE_SIZE));
    }

    if (page > pageCount) {
      return failure(filters);
    }

    return {
      status: "success",
      filters: { ...filters, page },
      items: items.map(mapFolio),
      total,
      pageCount,
    };
  } catch {
    console.error("Error interno al consultar los equipos del taller.");

    return failure(filters);
  }
}
