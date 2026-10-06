"use server";

import { revalidatePath } from "next/cache";

import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

export type UpdateTechnicianState = {
  status: "idle" | "success" | "error";
  message: string | null;
};

const uuidPattern =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export async function updateTechnician(
  previousState: UpdateTechnicianState,
  formData: FormData,
): Promise<UpdateTechnicianState> {
  void previousState;

  const technicianId = String(formData.get("technicianId") ?? "").trim();

  const name = String(formData.get("name") ?? "")
    .trim()
    .replace(/\s+/g, " ");

  const activeValue = String(formData.get("isActive") ?? "").trim();

  if (!uuidPattern.test(technicianId)) {
    return {
      status: "error",
      message: "El técnico indicado no es válido.",
    };
  }

  if (!name) {
    return {
      status: "error",
      message: "Ingresa el nombre completo del técnico.",
    };
  }

  if (activeValue !== "true" && activeValue !== "false") {
    return {
      status: "error",
      message: "Selecciona un estado válido para el técnico.",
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

    const { data: updatedTechnician, error } = await adminSupabase
      .from("tecnicos")
      .update({
        nombre_completo: name,
        activo: activeValue === "true",
      })
      .eq("id", technicianId)
      .select("id")
      .maybeSingle();

    if (error) {
      console.error("Error al actualizar técnico:", error);

      return {
        status: "error",
        message: "No fue posible actualizar el técnico. Inténtalo nuevamente.",
      };
    }

    if (!updatedTechnician) {
      return {
        status: "error",
        message: "No se encontró el técnico.",
      };
    }

    revalidatePath("/admin/tecnicos");
    revalidatePath(`/admin/tecnicos/${technicianId}`);

    return {
      status: "success",
      message: "Técnico actualizado correctamente.",
    };
  } catch (error) {
    console.error("Error interno al actualizar técnico:", error);

    return {
      status: "error",
      message: "No fue posible actualizar el técnico. Inténtalo nuevamente.",
    };
  }
}
