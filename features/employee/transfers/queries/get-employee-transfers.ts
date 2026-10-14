import "server-only";

import { getEmployeeSessionBranch } from "@/features/employee/auth/queries/get-employee-session-branch";
import type { GlobalFolioState } from "@/features/employee/repairs/lib/repair-list";
import { WORKSHOP_TRANSFER_DESTINATION } from "@/features/employee/transfers/lib/transfer-confirmation";
import {
  EMPLOYEE_TRANSFERS_PAGE_SIZE,
  normalizeTransferListFilters,
  type EmployeeTransferListItem,
  type EmployeeTransferListResult,
  type TransferDirection,
  type TransferListFilterInput,
  type TransferListFilters,
  type TransferListTab,
} from "@/features/employee/transfers/lib/transfer-list";
import { createAdminClient } from "@/lib/supabase/admin";

type TransferDatabaseRow = {
  id: string;
  direccion: TransferDirection;
  enviado_en: string;
  recibido_en: string | null;
};

type FolioDatabaseRow = {
  id: string;
  folio: string;
  cliente_nombre: string;
  cliente_telefono: string;
  marca: string;
  modelo: string;
  estado_global: GlobalFolioState;
  creado_en: string;
  actualizado_en: string;
  repairs: Array<{
    tipo: {
      categoria: {
        nombre: string;
        orden_visual: number;
      } | null;
    } | null;
  }>;
  movements: TransferDatabaseRow[];
};

const selection = `
  id,
  folio,
  cliente_nombre,
  cliente_telefono,
  marca,
  modelo,
  estado_global,
  creado_en,
  actualizado_en,
  repairs:reparaciones!fk_reparaciones_folio (
    tipo:tipos_reparacion!fk_reparaciones_tipo (
      categoria:categorias_reparacion!fk_tipos_reparacion_categoria (
        nombre,
        orden_visual
      )
    )
  ),
  movements:traslados!fk_traslados_folio_sucursal (
    id,
    direccion,
    enviado_en,
    recibido_en
  ),
  inTransit:traslados!fk_traslados_folio_sucursal (),
  workshopArrival:traslados!fk_traslados_folio_sucursal (),
  returnTrip:traslados!fk_traslados_folio_sucursal ()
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

  const digits = search.replace(/\D/g, "");
  const isPhoneSearch = /^[+\d\s().-]+$/.test(search) && digits.length >= 6;

  const words = isPhoneSearch ? [digits] : search.split(" ");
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

function mapFolio(
  row: FolioDatabaseRow,
  tab: TransferListTab,
  branchName: string,
): EmployeeTransferListItem {
  const categories = new Map<string, number>();

  for (const repair of row.repairs ?? []) {
    const category = repair.tipo?.categoria;

    if (category) {
      categories.set(category.nombre, category.orden_visual);
    }
  }

  const movements = row.movements ?? [];

  const matches =
    tab === "transit"
      ? movements.filter((movement) => movement.recibido_en === null)
      : tab === "workshop"
        ? movements.filter(
            (movement) =>
              movement.direccion === "sucursal_a_taller" &&
              movement.recibido_en !== null,
          )
        : [];

  if (
    (tab === "pending" && movements.length !== 0) ||
    (tab !== "pending" && matches.length !== 1) ||
    (tab === "workshop" &&
      movements.some((movement) => movement.direccion === "taller_a_sucursal"))
  ) {
    throw new Error("El folio no coincide con el traslado consultado.");
  }

  const movement = matches[0] ?? null;
  const returning = movement?.direccion === "taller_a_sucursal";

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
    createdAt: row.creado_en,
    updatedAt: row.actualizado_en,
    originName: returning ? WORKSHOP_TRANSFER_DESTINATION : branchName,
    destinationName: returning ? branchName : WORKSHOP_TRANSFER_DESTINATION,
    movement: movement
      ? {
          id: movement.id,
          direction: movement.direccion,
          sentAt: movement.enviado_en,
          receivedAt: movement.recibido_en,
        }
      : null,
  };
}

function failure(filters: TransferListFilters): EmployeeTransferListResult {
  return {
    status: "error",
    filters,
    message: "No fue posible consultar los traslados. Inténtalo nuevamente.",
  };
}

export async function getEmployeeTransfers(
  input: TransferListFilterInput = {},
): Promise<EmployeeTransferListResult | null> {
  const filters = normalizeTransferListFilters(input);

  try {
    const branch = await getEmployeeSessionBranch();

    if (!branch) return null;

    const branchId = branch.id;
    const branchName = branch.name;

    const supabase = createAdminClient();
    const searchFilter = buildSearchFilter(filters.search);

    const orderColumn =
      filters.sort === "updated" ? "actualizado_en" : "creado_en";

    const ascending = filters.sort === "oldest";

    function buildQuery(tab: TransferListTab, head = false) {
      const options = { count: "exact", head } as const;

      let query =
        tab === "pending"
          ? supabase
              .from("folios_pendientes_envio_taller_v1")
              .select(selection, options)
          : supabase.from("folios").select(selection, options);

      query = query.eq("sucursal_id", branchId).is("entregado_en", null);

      if (tab === "transit") {
        query = query
          .is("inTransit.recibido_en", null)
          .not("inTransit", "is", null);
      } else if (tab === "workshop") {
        query = query
          .eq("workshopArrival.direccion", "sucursal_a_taller")
          .not("workshopArrival.recibido_en", "is", null)
          .not("workshopArrival", "is", null)
          .eq("returnTrip.direccion", "taller_a_sucursal")
          .is("returnTrip", null);
      }

      if (searchFilter) {
        query = query.or(searchFilter);
      }

      return query;
    }

    function readPage(page: number) {
      const from = (page - 1) * EMPLOYEE_TRANSFERS_PAGE_SIZE;

      return buildQuery(filters.tab)
        .order(orderColumn, { ascending })
        .order("id", { ascending: true })
        .range(from, from + EMPLOYEE_TRANSFERS_PAGE_SIZE - 1)
        .abortSignal(AbortSignal.timeout(12_000))
        .overrideTypes<FolioDatabaseRow[], { merge: false }>();
    }

    function readTab(tab: TransferListTab) {
      return tab === filters.tab
        ? readPage(filters.page)
        : buildQuery(tab, true)
            .abortSignal(AbortSignal.timeout(12_000))
            .overrideTypes<FolioDatabaseRow[], { merge: false }>();
    }

    const [pending, transit, workshop] = await Promise.all([
      readTab("pending"),
      readTab("transit"),
      readTab("workshop"),
    ]);

    const results = { pending, transit, workshop };

    for (const tab of ["pending", "transit", "workshop"] as const) {
      if (tab === filters.tab) continue;

      const result = results[tab];

      if (result.error || result.count === null) {
        console.error(
          "Error al consultar el total de traslados:",
          result.error?.code ?? "SIN_TOTAL",
        );

        return failure(filters);
      }
    }

    let page = filters.page;
    let result = results[filters.tab];

    for (let attempt = 0; attempt < 3; attempt++) {
      if (result.error?.code === "PGRST103" && page > 1) {
        page = 1;
        result = await readPage(page);
        continue;
      }

      if (result.error || result.count === null || result.data === null) {
        console.error(
          "Error al consultar la página de traslados:",
          result.error?.code ?? "DATOS_INCOMPLETOS",
        );

        return failure(filters);
      }

      const total = result.count;

      const pageCount = Math.max(
        1,
        Math.ceil(total / EMPLOYEE_TRANSFERS_PAGE_SIZE),
      );

      const adjustedPage = Math.min(filters.page, pageCount);

      if (adjustedPage !== page) {
        page = adjustedPage;
        result = await readPage(page);
        continue;
      }

      return {
        status: "success",
        filters: { ...filters, page },
        items: result.data.map((row) => mapFolio(row, filters.tab, branchName)),
        counts: {
          pending: pending.count ?? 0,
          transit: transit.count ?? 0,
          workshop: workshop.count ?? 0,
          [filters.tab]: total,
        },
        total,
        pageCount,
      };
    }

    return failure(filters);
  } catch {
    console.error("Error interno al consultar los traslados.");

    return failure(filters);
  }
}
