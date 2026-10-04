"use client";

import { type FormEvent, useState } from "react";
import { useRouter } from "next/navigation";

import { createClient } from "@/lib/supabase/client";
import { TotpCodeInput } from "@/features/auth/components/totp-code-input";

type AdminMfaVerificationFormProps = {
  factorId: string;
};

export function AdminMfaVerificationForm({
  factorId,
}: AdminMfaVerificationFormProps) {
  const router = useRouter();

  const [code, setCode] = useState("");
  const [inputVersion, setInputVersion] = useState(0);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  function handleCodeChange(nextCode: string) {
    setCode(nextCode);
    setErrorMessage(null);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (code.length !== 6 || isSubmitting) return;

    setIsSubmitting(true);
    setErrorMessage(null);

    try {
      const supabase = createClient();

      const { error } = await supabase.auth.mfa.challengeAndVerify({
        factorId,
        code,
      });

      if (error) {
        setErrorMessage(
          "El código es incorrecto o ya expiró. Intenta nuevamente.",
        );
        setCode("");
        setInputVersion((version) => version + 1);
        return;
      }

      router.replace("/admin");
      router.refresh();
    } catch {
      setErrorMessage(
        "No fue posible verificar el código. Intenta nuevamente.",
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <form className="space-y-6" onSubmit={handleSubmit}>
      <div className="space-y-2 text-center">
        <h1 className="text-2xl font-semibold text-[var(--foreground)]">
          Verificación en dos pasos
        </h1>

        <p className="text-sm leading-6 text-[var(--muted-foreground)]">
          Ingresa el código de seis dígitos generado por tu aplicación de
          autenticación.
        </p>
      </div>

      <div className="flex justify-center">
        <TotpCodeInput
          key={inputVersion}
          disabled={isSubmitting}
          onCodeChange={handleCodeChange}
        />
      </div>

      {errorMessage && (
        <p
          role="alert"
          aria-live="polite"
          className="text-center text-sm font-medium text-red-600"
        >
          {errorMessage}
        </p>
      )}

      <button
        type="submit"
        disabled={code.length !== 6 || isSubmitting}
        className="h-11 w-full rounded-lg bg-[var(--primary)] px-4 text-sm font-semibold text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
      >
        {isSubmitting ? "Verificando..." : "Verificar y continuar"}
      </button>
    </form>
  );
}
