import { createClient } from "@/lib/supabase/server";

export type AdminProfile = {
  email: string;
  isMfaEnabled: boolean;
};

export async function getAdminProfile(): Promise<AdminProfile> {
  const supabase = await createClient();

  const [userResult, factorsResult] = await Promise.all([
    supabase.auth.getUser(),
    supabase.auth.mfa.listFactors(),
  ]);

  const user = userResult.data.user;

  if (userResult.error || !user || user.app_metadata.role !== "admin") {
    throw new Error("No fue posible consultar la cuenta administrativa.");
  }

  if (factorsResult.error || !factorsResult.data) {
    throw new Error("No fue posible consultar la configuración de seguridad.");
  }

  if (!user.email) {
    throw new Error(
      "La cuenta administrativa no tiene un correo electrónico válido.",
    );
  }

  const isMfaEnabled = factorsResult.data.totp.some(
    (factor) => factor.status === "verified",
  );

  return {
    email: user.email,
    isMfaEnabled,
  };
}
