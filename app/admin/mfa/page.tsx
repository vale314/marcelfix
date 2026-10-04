import { redirect } from "next/navigation";

import { MarcelFixLogo } from "@/components/brand/marcel-fix-logo";
import { AdminMfaEnrollmentForm } from "@/features/auth/components/admin-mfa-enrollment-form";
import { AdminMfaVerificationForm } from "@/features/auth/components/admin-mfa-verification-form";
import { createClient } from "@/lib/supabase/server";

export default async function AdminMfaPage() {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user || user.app_metadata.role !== "admin") {
    redirect("/admin/login");
  }

  const { data: assuranceLevel, error: assuranceLevelError } =
    await supabase.auth.mfa.getAuthenticatorAssuranceLevel();

  if (assuranceLevelError || !assuranceLevel) {
    throw new Error("No fue posible validar el nivel de autenticación.");
  }

  if (assuranceLevel.currentLevel === "aal2") {
    redirect("/admin");
  }

  const { data: factors, error: factorsError } =
    await supabase.auth.mfa.listFactors();

  if (factorsError || !factors) {
    throw new Error("No fue posible consultar la configuración de seguridad.");
  }

  const verifiedTotpFactor = factors.totp[0];

  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-50 px-4 py-10">
      <div className="w-full max-w-md space-y-8">
        <div className="flex justify-center">
          <MarcelFixLogo />
        </div>

        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
          {verifiedTotpFactor ? (
            <AdminMfaVerificationForm factorId={verifiedTotpFactor.id} />
          ) : (
            <AdminMfaEnrollmentForm />
          )}
        </section>

        <p className="text-center text-xs text-slate-500">
          Acceso exclusivo para la administración de MarcelFix.
        </p>
      </div>
    </main>
  );
}
