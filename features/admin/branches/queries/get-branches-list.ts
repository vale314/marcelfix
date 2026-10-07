import type { ResolvedBranchesFilters } from "@/features/admin/branches/lib/resolve-branches-filters";
import { createClient } from "@/lib/supabase/server";

export type BranchListItem = {
  id: string;
  name: string;
  address: string;
  isActive: boolean;
  createdAt: string;
};

export type BranchesListResult = {
  items: BranchListItem[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
};

function escapeLikePattern(value: string) {
  return value.replace(/[\\%_]/g, "\\$&");
}

export async function getBranchesList(
  filters: ResolvedBranchesFilters,
): Promise<BranchesListResult> {
  const supabase = await createClient();

  const from = (filters.page - 1) * filters.pageSize;
  const to = from + filters.pageSize - 1;

  let query = supabase
    .from("sucursales")
    .select("id, nombre, direccion, activo, creado_en", {
      count: "exact",
    })
    .order("nombre", { ascending: true })
    .range(from, to);

  if (filters.status === "activas") {
    query = query.eq("activo", true);
  }

  if (filters.status === "inactivas") {
    query = query.eq("activo", false);
  }

  if (filters.search) {
    query = query.ilike("nombre", `%${escapeLikePattern(filters.search)}%`);
  }

  const { data: branches, count, error } = await query;

  if (error) {
    throw new Error(
      `No fue posible consultar las sucursales: ${error.message}`,
    );
  }

  const total = count ?? 0;
  const totalPages = Math.max(1, Math.ceil(total / filters.pageSize));

  return {
    items: branches.map((branch) => ({
      id: branch.id,
      name: branch.nombre,
      address: branch.direccion,
      isActive: branch.activo,
      createdAt: branch.creado_en,
    })),
    total,
    page: filters.page,
    pageSize: filters.pageSize,
    totalPages,
  };
}
