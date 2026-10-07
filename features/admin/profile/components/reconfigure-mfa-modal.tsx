"use client";

import { LoaderCircle, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { type FormEvent, useCallback, useEffect, useState } from "react";

import { TotpCodeInput } from "@/features/auth/components/totp-code-input";
import { createClient } from "@/lib/supabase/client";

type EnrollmentData = {
  factorId: string;
  qrCode: string;
  secret: string;
};

export function ReconfigureMfaModal() {
  const [isOpen, setIsOpen] = useState(false);

  const closeModal = useCallback(() => {
    setIsOpen(false);
  }, []);

  return (
    <>
      <button
        type="button"
        onClick={() => setIsOpen(true)}
        className="inline-flex h-10 items-center justify-center rounded-lg border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
      >
        Reconfigurar 2FA
      </button>

      {isOpen && <ReconfigureMfaDialog onClose={closeModal} />}
    </>
  );
}

type ReconfigureMfaDialogProps = {
  onClose: () => void;
};

function ReconfigureMfaDialog({ onClose }: ReconfigureMfaDialogProps) {
  const router = useRouter();

  const [hasStarted, setHasStarted] = useState(false);
  const [isPreparing, setIsPreparing] = useState(false);
  const [enrollment, setEnrollment] = useState<EnrollmentData | null>(null);

  const [code, setCode] = useState("");
  const [inputVersion, setInputVersion] = useState(0);
  const [preparationError, setPreparationError] = useState<string | null>(null);
  const [verificationError, setVerificationError] = useState<string | null>(
    null,
  );
  const [isVerifying, setIsVerifying] = useState(false);

  const canClose =
    !isPreparing && !isVerifying && (!hasStarted || Boolean(preparationError));

  const handleClose = useCallback(() => {
    if (canClose) {
      onClose();
    }
  }, [canClose, onClose]);

  useEffect(() => {
    function handleEscape(event: KeyboardEvent) {
      if (event.key === "Escape") {
        handleClose();
      }
    }

    document.addEventListener("keydown", handleEscape);

    return () => {
      document.removeEventListener("keydown", handleEscape);
    };
  }, [handleClose]);

  async function startReconfiguration() {
    if (isPreparing) return;

    setHasStarted(true);
    setIsPreparing(true);
    setPreparationError(null);
    setEnrollment(null);

    try {
      const supabase = createClient();

      const { data: factors, error: factorsError } =
        await supabase.auth.mfa.listFactors();

      if (factorsError || !factors) {
        throw (
          factorsError ?? new Error("No se pudieron consultar los factores.")
        );
      }

      const totpFactors = factors.all.filter(
        (factor) => factor.factor_type === "totp",
      );

      for (const factor of totpFactors) {
        const { error } = await supabase.auth.mfa.unenroll({
          factorId: factor.id,
        });

        if (error) {
          throw error;
        }
      }

      const { data, error } = await supabase.auth.mfa.enroll({
        factorType: "totp",
        friendlyName: "MarcelFix Admin",
      });

      if (error || !data) {
        throw error ?? new Error("No se pudo crear el nuevo factor.");
      }

      setEnrollment({
        factorId: data.id,
        qrCode: data.totp.qr_code,
        secret: data.totp.secret,
      });
    } catch (error) {
      console.error("Error al reconfigurar 2FA:", error);

      setPreparationError(
        "No fue posible preparar la nueva configuración. Intenta nuevamente.",
      );
    } finally {
      setIsPreparing(false);
    }
  }

  function handleCodeChange(nextCode: string) {
    setCode(nextCode);
    setVerificationError(null);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!enrollment || code.length !== 6 || isVerifying) {
      return;
    }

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

      router.refresh();
      onClose();
    } catch {
      setVerificationError(
        "No fue posible verificar el código. Intenta nuevamente.",
      );
    } finally {
      setIsVerifying(false);
    }
  }

  return (
    <div
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) {
          handleClose();
        }
      }}
      className="fixed inset-0 z-50 grid place-items-center overflow-y-auto bg-slate-950/40 p-4 backdrop-blur-[2px]"
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="reconfigure-mfa-title"
        className="max-h-[calc(100vh-2rem)] w-full max-w-md overflow-y-auto rounded-2xl border border-slate-200 bg-white shadow-2xl"
      >
        <header className="flex items-start justify-between border-b border-slate-200 px-6 py-5">
          <h2
            id="reconfigure-mfa-title"
            className="text-xl font-semibold text-slate-950"
          >
            Reconfigurar 2FA
          </h2>

          <button
            type="button"
            onClick={handleClose}
            disabled={!canClose}
            aria-label="Cerrar"
            className="grid size-9 place-items-center rounded-lg text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 disabled:cursor-not-allowed disabled:opacity-40"
          >
            <X aria-hidden="true" className="size-5" />
          </button>
        </header>

        {!hasStarted && (
          <>
            <div className="space-y-4 px-6 py-6">
              <p className="text-sm leading-6 text-slate-600">
                Se desactivará la configuración actual y deberás escanear un
                nuevo código QR en tu aplicación de autenticación.
              </p>

              <p className="rounded-lg bg-amber-50 px-3 py-2 text-sm font-medium text-amber-800">
                Los códigos generados con la configuración anterior dejarán de
                funcionar.
              </p>
            </div>

            <footer className="flex justify-end gap-3 border-t border-slate-200 px-6 py-4">
              <button
                type="button"
                onClick={handleClose}
                className="h-10 rounded-lg border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
              >
                Cancelar
              </button>

              <button
                type="button"
                onClick={() => void startReconfiguration()}
                className="h-10 rounded-lg bg-[var(--primary)] px-4 text-sm font-semibold text-white! transition hover:opacity-90"
              >
                Continuar
              </button>
            </footer>
          </>
        )}

        {hasStarted && !enrollment && !preparationError && (
          <div className="space-y-4 px-6 py-10 text-center">
            <LoaderCircle
              aria-hidden="true"
              className="mx-auto size-8 animate-spin text-[var(--primary)]"
            />

            <p className="text-sm text-slate-500">
              Preparando la nueva configuración...
            </p>
          </div>
        )}

        {preparationError && (
          <>
            <div className="space-y-4 px-6 py-6">
              <p
                role="alert"
                className="rounded-lg bg-red-50 px-3 py-2 text-sm font-medium text-red-700"
              >
                {preparationError}
              </p>
            </div>

            <footer className="flex justify-end gap-3 border-t border-slate-200 px-6 py-4">
              <button
                type="button"
                onClick={handleClose}
                className="h-10 rounded-lg border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
              >
                Cerrar
              </button>

              <button
                type="button"
                onClick={() => void startReconfiguration()}
                className="h-10 rounded-lg bg-[var(--primary)] px-4 text-sm font-semibold text-white! transition hover:opacity-90"
              >
                Reintentar
              </button>
            </footer>
          </>
        )}

        {enrollment && (
          <form onSubmit={handleSubmit}>
            <div className="space-y-5 px-6 py-6">
              <p className="text-sm leading-6 text-slate-500">
                Escanea este código con Google Authenticator, Authy o cualquier
                aplicación compatible.
              </p>

              <div className="flex justify-center rounded-xl bg-slate-50 p-4">
                {/* El QR es una imagen dinámica generada por Supabase. */}
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={enrollment.qrCode}
                  alt="Nuevo código QR para configurar 2FA"
                  className="size-48"
                />
              </div>

              <div className="space-y-2">
                <p className="text-center text-xs text-slate-500">
                  Si no puedes escanearlo, ingresa manualmente esta clave:
                </p>

                <code className="block overflow-x-auto rounded-lg bg-slate-100 px-3 py-2 text-center text-xs font-semibold text-slate-700">
                  {enrollment.secret}
                </code>
              </div>

              <div className="space-y-3">
                <p className="text-center text-sm font-medium text-slate-700">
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

              <p className="text-center text-xs leading-5 text-slate-500">
                Completa la verificación para proteger nuevamente la cuenta.
              </p>
            </div>

            <footer className="flex justify-end border-t border-slate-200 px-6 py-4">
              <button
                type="submit"
                disabled={code.length !== 6 || isVerifying}
                className="inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-[var(--primary)] px-4 text-sm font-semibold text-white! transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {isVerifying && (
                  <LoaderCircle
                    aria-hidden="true"
                    className="size-4 animate-spin"
                  />
                )}

                {isVerifying ? "Verificando..." : "Activar nueva configuración"}
              </button>
            </footer>
          </form>
        )}
      </section>
    </div>
  );
}
