"use server";

import { revalidatePath } from "next/cache";

import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

export type UpdateEmployeeState = {
  status: "idle" | "success" | "error";
  message: string | null;
};

const uuidPattern =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export async function updateEmployee(
  previousState: UpdateEmployeeState,
  formData: FormData,
): Promise<UpdateEmployeeState> {
  void previousState;

  const employeeId = String(formData.get("employeeId") ?? "").trim();

  const name = String(formData.get("name") ?? "")
    .trim()
    .replace(/\s+/g, " ");

  const activeValue = String(formData.get("isActive") ?? "").trim();

  if (!uuidPattern.test(employeeId)) {
    return {
      status: "error",
      message: "El empleado indicado no es válido.",
    };
  }

  if (!name) {
    return {
      status: "error",
      message: "Ingresa el nombre completo del empleado.",
    };
  }

  if (activeValue !== "true" && activeValue !== "false") {
    return {
      status: "error",
      message: "Selecciona un estado válido para el empleado.",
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

    const { data: updatedEmployee, error } = await adminSupabase
      .from("empleados")
      .update({
        nombre_completo: name,
        activo: activeValue === "true",
      })
      .eq("id", employeeId)
      .select("id")
      .maybeSingle();

    if (error) {
      console.error("Error al actualizar empleado:", error);

      return {
        status: "error",
        message: "No fue posible actualizar el empleado. Inténtalo nuevamente.",
      };
    }

    if (!updatedEmployee) {
      return {
        status: "error",
        message: "No se encontró el empleado.",
      };
    }

    revalidatePath("/admin/empleados");
    revalidatePath(`/admin/empleados/${employeeId}`);

    return {
      status: "success",
      message: "Empleado actualizado correctamente.",
    };
  } catch (error) {
    console.error("Error interno al actualizar empleado:", error);

    return {
      status: "error",
      message: "No fue posible actualizar el empleado. Inténtalo nuevamente.",
    };
  }
}
