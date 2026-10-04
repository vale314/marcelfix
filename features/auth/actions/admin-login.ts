"use server";

import { redirect } from "next/navigation";

import { createClient } from "@/lib/supabase/server";

export type AdminLoginState = {
  error: string | null;
};

export async function loginAdmin(
  previousState: AdminLoginState,
  formData: FormData,
): Promise<AdminLoginState> {
  void previousState;

  const email = String(formData.get("email") ?? "")
    .trim()
    .toLowerCase();

  const password = String(formData.get("password") ?? "");

  if (!email || !password) {
    return {
      error: "Ingresa el correo electrónico y la contraseña.",
    };
  }

  const supabase = await createClient();

  const { data, error } = await supabase.auth.signInWithPassword({
    email,
    password,
  });

  const isAdmin = data.user?.app_metadata.role === "admin";

  if (error || !data.user || !isAdmin) {
    if (data.user) {
      await supabase.auth.signOut();
    }

    return {
      error: "El correo electrónico o la contraseña son incorrectos.",
    };
  }

  redirect("/admin/mfa");
}
