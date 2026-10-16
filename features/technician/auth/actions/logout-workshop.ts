"use server";

import { redirect } from "next/navigation";

import { createClient } from "@/lib/supabase/server";

export type WorkshopLogoutState = {
  error: string | null;
};

export async function logoutWorkshop(
  previousState: WorkshopLogoutState,
): Promise<WorkshopLogoutState> {
  void previousState;

  try {
    const supabase = await createClient();
    const { error } = await supabase.auth.signOut({ scope: "local" });

    if (error) {
      return {
        error: "No fue posible cerrar sesión. Inténtalo nuevamente.",
      };
    }
  } catch {
    return {
      error: "No fue posible cerrar sesión. Inténtalo nuevamente.",
    };
  }

  redirect("/tecnico/login");
}
