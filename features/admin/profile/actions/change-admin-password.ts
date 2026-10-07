"use server";

import { createClient } from "@/lib/supabase/server";

export type ChangeAdminPasswordState = {
  status: "idle" | "error" | "success";
  message: string | null;
  fieldErrors: {
    newPassword?: string;
    confirmPassword?: string;
  };
};

export async function changeAdminPassword(
  previousState: ChangeAdminPasswordState,
  formData: FormData,
): Promise<ChangeAdminPasswordState> {
  void previousState;

  const supabase = await createClient();

  const { data: claimsData, error: claimsError } =
    await supabase.auth.getClaims();

  const claims = claimsData?.claims;

  if (
    claimsError ||
    !claims ||
    claims.app_metadata?.role !== "admin" ||
    claims.aal !== "aal2"
  ) {
    return {
      status: "error",
      message:
        "Tu sesión administrativa no es válida. Vuelve a iniciar sesión.",
      fieldErrors: {},
    };
  }

  const newPassword = String(formData.get("newPassword") ?? "");

  const confirmPassword = String(formData.get("confirmPassword") ?? "");

  const fieldErrors: ChangeAdminPasswordState["fieldErrors"] = {};

  if (newPassword.length < 8) {
    fieldErrors.newPassword =
      "La contraseña debe contener al menos 8 caracteres.";
  } else if (newPassword.length > 72) {
    fieldErrors.newPassword =
      "La contraseña no puede superar los 72 caracteres.";
  }

  if (!confirmPassword) {
    fieldErrors.confirmPassword = "Confirma la nueva contraseña.";
  } else if (newPassword !== confirmPassword) {
    fieldErrors.confirmPassword = "Las contraseñas ingresadas no coinciden.";
  }

  if (Object.keys(fieldErrors).length > 0) {
    return {
      status: "error",
      message: "Revisa la información ingresada.",
      fieldErrors,
    };
  }

  try {
    const { error } = await supabase.auth.updateUser({
      password: newPassword,
    });

    if (error) {
      console.error("Error al cambiar la contraseña administrativa:", error);

      return {
        status: "error",
        message:
          "No fue posible actualizar la contraseña. Inténtalo nuevamente.",
        fieldErrors: {},
      };
    }

    return {
      status: "success",
      message: "Contraseña actualizada correctamente.",
      fieldErrors: {},
    };
  } catch (error) {
    console.error(
      "Error interno al cambiar la contraseña administrativa:",
      error,
    );

    return {
      status: "error",
      message: "No fue posible actualizar la contraseña. Inténtalo nuevamente.",
      fieldErrors: {},
    };
  }
}
