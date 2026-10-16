"use server";

import type { User } from "@supabase/supabase-js";

import type { ChangeAdminPasswordState } from "@/features/admin/profile/actions/change-admin-password";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

export type ChangeWorkshopPasswordState = ChangeAdminPasswordState;

const authUsersPageSize = 100;
const maxAuthUserPages = 100;
const uuidPattern =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function failure(): ChangeWorkshopPasswordState {
  return {
    status: "error",
    message:
      "No fue posible actualizar la contraseña del taller. Inténtalo nuevamente.",
    fieldErrors: {},
  };
}

function invalidSession(): ChangeWorkshopPasswordState {
  return {
    status: "error",
    message:
      "Tu sesión administrativa no es válida. Vuelve a iniciar sesión.",
    fieldErrors: {},
  };
}

async function findWorkshopUser(
  supabase: ReturnType<typeof createAdminClient>,
  email: string,
): Promise<User | null> {
  for (let page = 1; page <= maxAuthUserPages; page++) {
    const { data, error } = await supabase.auth.admin.listUsers({
      page,
      perPage: authUsersPageSize,
    });

    if (error) {
      throw new Error("No fue posible consultar la cuenta del taller.");
    }

    const user = data.users.find(
      (candidate) => candidate.email?.trim().toLowerCase() === email,
    );

    if (user) {
      return user;
    }

    if (data.users.length < authUsersPageSize) {
      return null;
    }
  }

  throw new Error("No fue posible identificar la cuenta del taller.");
}

export async function changeWorkshopPassword(
  previousState: ChangeWorkshopPasswordState,
  formData: FormData,
): Promise<ChangeWorkshopPasswordState> {
  void previousState;

  try {
    const sessionClient = await createClient();
    const { data: claimsData, error: claimsError } =
      await sessionClient.auth.getClaims();
    const claims = claimsData?.claims;

    if (
      claimsError ||
      !claims ||
      claims.app_metadata?.role !== "admin" ||
      claims.aal !== "aal2"
    ) {
      return invalidSession();
    }

    // Confirma también la cuenta actual en Auth antes de usar el cliente privado.
    const { data: userData, error: userError } =
      await sessionClient.auth.getUser();
    const administrator = userData.user;

    if (
      userError ||
      !administrator ||
      administrator.id !== claims.sub ||
      administrator.app_metadata?.role !== "admin"
    ) {
      return invalidSession();
    }

    const passwordValue = formData.get("newPassword");
    const confirmationValue = formData.get("confirmPassword");
    const newPassword = typeof passwordValue === "string" ? passwordValue : "";
    const confirmPassword =
      typeof confirmationValue === "string" ? confirmationValue : "";
    const fieldErrors: ChangeWorkshopPasswordState["fieldErrors"] = {};

    if (newPassword.length < 8 || !newPassword.trim()) {
      fieldErrors.newPassword =
        "La contraseña debe contener al menos 8 caracteres.";
    } else if (newPassword.length > 72) {
      fieldErrors.newPassword =
        "La contraseña no puede superar los 72 caracteres.";
    }

    if (!confirmPassword) {
      fieldErrors.confirmPassword = "Confirma la nueva contraseña.";
    } else if (newPassword !== confirmPassword) {
      fieldErrors.confirmPassword =
        "Las contraseñas ingresadas no coinciden.";
    }

    if (Object.keys(fieldErrors).length > 0) {
      return {
        status: "error",
        message: "Revisa la información ingresada.",
        fieldErrors,
      };
    }

    // El destino se resuelve con la misma configuración que usa el login del taller.
    // El formulario no puede elegir el correo ni el identificador que se modifica.
    const workshopEmail = process.env.MARCELFIX_WORKSHOP_EMAIL
      ?.trim()
      .toLowerCase();

    if (!workshopEmail) {
      return {
        status: "error",
        message: "El acceso al taller no está configurado. Revisa la configuración del sistema.",
        fieldErrors: {},
      };
    }

    const adminClient = createAdminClient();
    const workshopUser = await findWorkshopUser(adminClient, workshopEmail);

    if (
      !workshopUser ||
      !uuidPattern.test(workshopUser.id) ||
      workshopUser.id === administrator.id ||
      workshopUser.app_metadata?.role !== "taller"
    ) {
      return {
        status: "error",
        message: "No fue posible identificar la cuenta del taller. Revisa la configuración del sistema.",
        fieldErrors: {},
      };
    }

    const { data, error } = await adminClient.auth.admin.updateUserById(
      workshopUser.id,
      { password: newPassword },
    );

    if (error?.code === "weak_password" || error?.code === "same_password") {
      return {
        status: "error",
        message: "Revisa la nueva contraseña.",
        fieldErrors: {
          newPassword: error.code === "same_password"
            ? "La nueva contraseña debe ser diferente a la actual."
            : "Usa una contraseña más segura, con mayúsculas, minúsculas, números y símbolos.",
        },
      };
    }

    if (error || !data.user || data.user.id !== workshopUser.id) {
      return failure();
    }

    return {
      status: "success",
      message: "Contraseña del taller actualizada correctamente.",
      fieldErrors: {},
    };
  } catch {
    console.error("Error interno al actualizar la contraseña del taller.");
    return failure();
  }
}
