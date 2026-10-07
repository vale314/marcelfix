"use server";

import { revalidatePath } from "next/cache";

import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

export type UpdateBranchState = {
  status: "idle" | "success" | "error";
  message: string | null;
};

const uuidPattern =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export async function updateBranch(
  previousState: UpdateBranchState,
  formData: FormData,
): Promise<UpdateBranchState> {
  void previousState;

  const branchId = String(formData.get("branchId") ?? "").trim();

  const name = String(formData.get("name") ?? "")
    .trim()
    .replace(/\s+/g, " ");

  const address = String(formData.get("address") ?? "")
    .trim()
    .replace(/\s+/g, " ");

  const activeValue = String(formData.get("isActive") ?? "").trim();

  if (!uuidPattern.test(branchId)) {
    return {
      status: "error",
      message: "La sucursal indicada no es válida.",
    };
  }

  if (!name) {
    return {
      status: "error",
      message: "Ingresa el nombre de la sucursal.",
    };
  }

  if (!address) {
    return {
      status: "error",
      message: "Ingresa la dirección de la sucursal.",
    };
  }

  if (activeValue !== "true" && activeValue !== "false") {
    return {
      status: "error",
      message: "Selecciona un estado válido para la sucursal.",
    };
  }

  const supabase = await createClient();

  const { data, error: claimsError } = await supabase.auth.getClaims();
  const claims = data?.claims;

  if (
    claimsError ||
    !claims ||
    claims.app_metadata?.role !== "admin" ||
    claims.aal !== "aal2"
  ) {
    return {
      status: "error",
      message: "Tu sesión administrativa no es válida.",
    };
  }

  try {
    const adminSupabase = createAdminClient();

    const { data: updatedBranch, error } = await adminSupabase
      .from("sucursales")
      .update({
        nombre: name,
        direccion: address,
        activo: activeValue === "true",
      })
      .eq("id", branchId)
      .select("id")
      .maybeSingle();

    if (error?.code === "23505") {
      return {
        status: "error",
        message: "Ya existe otra sucursal con este nombre.",
      };
    }

    if (error) {
      console.error("Error al actualizar sucursal:", error);

      return {
        status: "error",
        message: "No fue posible actualizar la sucursal. Inténtalo nuevamente.",
      };
    }

    if (!updatedBranch) {
      return {
        status: "error",
        message: "No se encontró la sucursal.",
      };
    }

    revalidatePath("/admin/sucursales");
    revalidatePath(`/admin/sucursales/${branchId}`);

    return {
      status: "success",
      message: "Sucursal actualizada correctamente.",
    };
  } catch (error) {
    console.error("Error interno al actualizar sucursal:", error);

    return {
      status: "error",
      message: "No fue posible actualizar la sucursal. Inténtalo nuevamente.",
    };
  }
}
