"use server";

import { revalidatePath } from "next/cache";

import { ADMIN_CATALOG_PATH } from "@/features/admin/equipment-catalog/lib/catalog";
import { getAdminCatalogSession } from "@/features/admin/equipment-catalog/queries/get-admin-catalog-session";
import { cleanCatalogName, isCatalogId, isCatalogName } from "@/features/equipment-catalog/lib/equipment-catalog";
import { createAdminClient } from "@/lib/supabase/admin";

export type UpdateCatalogEntryState = { status: "idle" | "success" | "error"; message: string | null };
const failure = (message: string): UpdateCatalogEntryState => ({ status: "error", message });

export async function updateCatalogEntry(
  previousState: UpdateCatalogEntryState,
  formData: FormData,
): Promise<UpdateCatalogEntryState> {
  void previousState;
  const id = formData.get("id");
  const kind = formData.get("kind");
  const rawName = formData.get("name");
  const name = typeof rawName === "string" ? cleanCatalogName(rawName) : "";
  const active = formData.get("isActive");
  const updatedAt = formData.get("updatedAt");
  if (!isCatalogId(id) || (kind !== "brand" && kind !== "model") ||
    !isCatalogName(name) || (active !== "true" && active !== "false") ||
    typeof updatedAt !== "string" || updatedAt.length > 80 || !Number.isFinite(Date.parse(updatedAt))) {
    return failure("Revisa el nombre y el estado del registro.");
  }
  try {
    const session = await getAdminCatalogSession();
    if (!session) return failure("Tu sesión administrativa no es válida. Inicia sesión y completa la verificación.");
    const table = kind === "brand" ? "marcas_catalogo" : "modelos_catalogo";
    const { data, error } = await createAdminClient().from(table)
      .update({ nombre: name, activo: active === "true", actualizado_por_admin_id: session.adminId })
      .eq("id", id).eq("actualizado_en", updatedAt)
      .select("id").abortSignal(AbortSignal.timeout(12_000)).maybeSingle();
    if (error?.code === "23505") {
      return failure(kind === "brand"
        ? "Ya existe una marca activa con ese nombre."
        : "Ya existe un modelo activo con ese nombre dentro de esta marca.");
    }
    if (error) {
      console.error("Error al actualizar el catálogo:", error.code);
      return failure("No fue posible guardar los cambios. Inténtalo nuevamente.");
    }
    if (!data) return failure("El registro cambió o ya no está disponible. Actualiza la lista y vuelve a abrirlo.");
    revalidatePath(ADMIN_CATALOG_PATH);
    revalidatePath("/empleado/recepcion");
    return { status: "success", message: "Cambios guardados correctamente." };
  } catch {
    return failure("No fue posible guardar los cambios. Inténtalo nuevamente.");
  }
}
