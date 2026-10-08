import "server-only";

import { createAdminClient } from "@/lib/supabase/admin";

export type RepairTypeOption = {
  id: string;
  name: string;
};

export type RepairCategoryOption = {
  id: string;
  name: string;
  repairTypes: RepairTypeOption[];
};

export async function getRepairCatalog(): Promise<RepairCategoryOption[]> {
  const supabase = createAdminClient();

  const [categoriesResult, repairTypesResult] = await Promise.all([
    supabase
      .from("categorias_reparacion")
      .select("id, nombre, orden_visual")
      .order("orden_visual", {
        ascending: true,
      }),

    supabase
      .from("tipos_reparacion")
      .select(
        `
          id,
          categoria_reparacion_id,
          nombre,
          orden_visual
        `,
      )
      .order("orden_visual", {
        ascending: true,
      }),
  ]);

  if (categoriesResult.error) {
    throw new Error(
      `No fue posible consultar las categorías de reparación: ${categoriesResult.error.message}`,
    );
  }

  if (repairTypesResult.error) {
    throw new Error(
      `No fue posible consultar los tipos de reparación: ${repairTypesResult.error.message}`,
    );
  }

  const repairTypesByCategory = new Map<string, RepairTypeOption[]>();

  for (const repairType of repairTypesResult.data ?? []) {
    const categoryRepairTypes =
      repairTypesByCategory.get(repairType.categoria_reparacion_id) ?? [];

    categoryRepairTypes.push({
      id: repairType.id,
      name: repairType.nombre,
    });

    repairTypesByCategory.set(
      repairType.categoria_reparacion_id,
      categoryRepairTypes,
    );
  }

  return (categoriesResult.data ?? []).map((category) => ({
    id: category.id,
    name: category.nombre,
    repairTypes: repairTypesByCategory.get(category.id) ?? [],
  }));
}
