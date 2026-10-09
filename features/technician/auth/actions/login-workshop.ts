"use server";

import { redirect } from "next/navigation";

import { createClient } from "@/lib/supabase/server";

export type WorkshopLoginState = {
  error: string | null;
};

export async function loginWorkshop(
  previousState: WorkshopLoginState,
  formData: FormData,
): Promise<WorkshopLoginState> {
  void previousState;

  const password = formData.get("password");

  if (typeof password !== "string" || password.length === 0) {
    return {
      error: "Ingresa la contraseña del taller.",
    };
  }

  const email = process.env.MARCELFIX_WORKSHOP_EMAIL?.trim().toLowerCase();

  if (!email) {
    return {
      error:
        "El acceso al taller no está configurado. Contacta al administrador.",
    };
  }

  try {
    const supabase = await createClient();

    const { data, error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });

    if (error || !data.user || !data.session) {
      return {
        error:
          "No fue posible iniciar sesión. Revisa la contraseña e inténtalo nuevamente.",
      };
    }

    if (data.user.app_metadata?.role !== "taller") {
      await supabase.auth.signOut({ scope: "local" });

      return {
        error:
          "La cuenta configurada no tiene acceso al taller. Contacta al administrador.",
      };
    }
  } catch (error) {
    console.error("Error interno al iniciar sesión del taller:", error);

    return {
      error: "Ocurrió un problema al iniciar sesión. Inténtalo nuevamente.",
    };
  }

  redirect("/tecnico");
}
