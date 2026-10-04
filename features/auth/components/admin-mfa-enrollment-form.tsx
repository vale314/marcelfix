"use client";

import { type FormEvent, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";

import { createClient } from "@/lib/supabase/client";
import { TotpCodeInput } from "@/features/auth/components/totp-code-input";

type EnrollmentData = {
  factorId: string;
  qrCode: string;
  secret: string;
};

export function AdminMfaEnrollmentForm() {
  const router = useRouter();
  const enrollmentStarted = useRef(false);

  const [enrollment, setEnrollment] = useState<EnrollmentData | null>(null);
  const [code, setCode] = useState("");
  const [inputVersion, setInputVersion] = useState(0);
  const [loadingError, setLoadingError] = useState<string | null>(null);
  const [verificationError, setVerificationError] = useState<string | null>(
    null,
  );
  const [isVerifying, setIsVerifying] = useState(false);

  useEffect(() => {
    if (enrollmentStarted.current) return;

    enrollmentStarted.current = true;

    async function startEnrollment() {
      try {
        const supabase = createClient();

        const { data: factors, error: factorsError } =
          await supabase.auth.mfa.listFactors();

        if (factorsError || !factors) {
          throw factorsError ?? new Error("No se pudieron consultar factores.");
        }

        const unverifiedFactors = factors.all.filter(
          (factor) =>
            factor.factor_type === "totp" && factor.status === "unverified",
        );

        for (const factor of unverifiedFactors) {
          const { error } = await supabase.auth.mfa.unenroll({
            factorId: factor.id,
          });

          if (error) throw error;
        }

        const { data, error } = await supabase.auth.mfa.enroll({
          factorType: "totp",
          friendlyName: "MarcelFix Admin",
        });

        if (error || !data) {
          throw error ?? new Error("No se pudo crear el factor.");
        }

        setEnrollment({
          factorId: data.id,
          qrCode: data.totp.qr_code,
          secret: data.totp.secret,
        });
      } catch {
        setLoadingError(
          "No fue posible iniciar la configuración. Recarga la página e intenta nuevamente.",
        );
      }
    }

    void startEnrollment();
  }, []);

  function handleCodeChange(nextCode: string) {
    setCode(nextCode);
    setVerificationError(null);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!enrollment || code.length !== 6 || isVerifying) return;

    setIsVerifying(true);
    setVerificationError(null);

    try {
      const supabase = createClient();

      const { error } = await supabase.auth.mfa.challengeAndVerify({
        factorId: enrollment.factorId,
        code,
      });

      if (error) {
        setVerificationError(
          "El código es incorrecto o ya expiró. Intenta nuevamente.",
        );
        setCode("");
        setInputVersion((version) => version + 1);
        return;
      }

      router.replace("/admin");
      router.refresh();
    } catch {
      setVerificationError(
        "No fue posible verificar el código. Intenta nuevamente.",
      );
    } finally {
      setIsVerifying(false);
    }
  }

  if (loadingError) {
    return (
      <div className="space-y-5 text-center">
        <h1 className="text-2xl font-semibold text-[var(--foreground)]">
          No pudimos configurar el acceso
        </h1>

        <p role="alert" className="text-sm leading-6 text-red-600">
          {loadingError}
        </p>

        <button
          type="button"
          onClick={() => window.location.reload()}
          className="h-11 w-full rounded-lg bg-[var(--primary)] px-4 text-sm font-semibold text-white transition hover:bg-blue-700"
        >
          Reintentar
        </button>
      </div>
    );
  }

  if (!enrollment) {
    return (
      <div className="space-y-4 text-center">
        <div
          aria-hidden="true"
          className="mx-auto h-8 w-8 animate-spin rounded-full border-4 border-blue-100 border-t-[var(--primary)]"
        />

        <p className="text-sm text-[var(--muted-foreground)]">
          Preparando la verificación en dos pasos...
        </p>
      </div>
    );
  }

  return (
    <form className="space-y-6" onSubmit={handleSubmit}>
      <div className="space-y-2 text-center">
        <h1 className="text-2xl font-semibold text-[var(--foreground)]">
          Configura la verificación
        </h1>

        <p className="text-sm leading-6 text-[var(--muted-foreground)]">
          Escanea este código QR con Google Authenticator, Authy o cualquier
          aplicación compatible.
        </p>
      </div>

      <div className="flex justify-center rounded-xl bg-slate-50 p-4">
        {/* El QR es una imagen dinámica generada por Supabase. */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={enrollment.qrCode}
          alt="Código QR para configurar la autenticación"
          className="h-52 w-52"
        />
      </div>

      <div className="space-y-2">
        <p className="text-center text-xs text-[var(--muted-foreground)]">
          Si no puedes escanearlo, ingresa manualmente esta clave:
        </p>

        <code className="block overflow-x-auto rounded-lg bg-slate-100 px-3 py-2 text-center text-xs font-semibold text-slate-700">
          {enrollment.secret}
        </code>
      </div>

      <div className="space-y-3">
        <p className="text-center text-sm font-medium text-[var(--foreground)]">
          Ingresa el código generado
        </p>

        <div className="flex justify-center">
          <TotpCodeInput
            key={inputVersion}
            disabled={isVerifying}
            onCodeChange={handleCodeChange}
          />
        </div>
      </div>

      {verificationError && (
        <p
          role="alert"
          aria-live="polite"
          className="text-center text-sm font-medium text-red-600"
        >
          {verificationError}
        </p>
      )}

      <button
        type="submit"
        disabled={code.length !== 6 || isVerifying}
        className="h-11 w-full rounded-lg bg-[var(--primary)] px-4 text-sm font-semibold text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
      >
        {isVerifying ? "Verificando..." : "Activar y continuar"}
      </button>
    </form>
  );
}
