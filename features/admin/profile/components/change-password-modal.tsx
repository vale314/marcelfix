"use client";

import { LoaderCircle, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useActionState, useCallback, useEffect, useState } from "react";

import {
  changeAdminPassword,
  type ChangeAdminPasswordState,
} from "@/features/admin/profile/actions/change-admin-password";

const initialChangeAdminPasswordState: ChangeAdminPasswordState = {
  status: "idle",
  message: null,
  fieldErrors: {},
};

export function ChangePasswordModal() {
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
        Cambiar contraseña
      </button>

      {isOpen && <ChangePasswordDialog onClose={closeModal} />}
    </>
  );
}

type ChangePasswordDialogProps = {
  onClose: () => void;
};

function ChangePasswordDialog({ onClose }: ChangePasswordDialogProps) {
  const router = useRouter();

  const [state, formAction, isPending] = useActionState(
    changeAdminPassword,
    initialChangeAdminPasswordState,
  );

  const handleClose = useCallback(() => {
    if (!isPending) {
      onClose();
    }
  }, [isPending, onClose]);

  useEffect(() => {
    if (state.status === "success") {
      router.refresh();
      onClose();
    }
  }, [onClose, router, state.status]);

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

  return (
    <div
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) {
          handleClose();
        }
      }}
      className="fixed inset-0 z-50 grid place-items-center bg-slate-950/40 p-4 backdrop-blur-[2px]"
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="change-password-title"
        aria-describedby="change-password-description"
        className="w-full max-w-md rounded-2xl border border-slate-200 bg-white shadow-2xl"
      >
        <header className="flex items-start justify-between border-b border-slate-200 px-6 py-5">
          <h2
            id="change-password-title"
            className="text-xl font-semibold text-slate-950"
          >
            Cambiar contraseña
          </h2>

          <button
            type="button"
            onClick={handleClose}
            disabled={isPending}
            aria-label="Cerrar"
            className="grid size-9 place-items-center rounded-lg text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <X aria-hidden="true" className="size-5" />
          </button>
        </header>

        <form action={formAction}>
          <div className="space-y-5 px-6 py-6">
            <p
              id="change-password-description"
              className="text-sm leading-6 text-slate-500"
            >
              Establece una nueva contraseña para acceder a MarcelFix Admin.
            </p>

            <PasswordField
              name="newPassword"
              label="Nueva contraseña"
              placeholder="Mínimo 8 caracteres"
              autoFocus
              disabled={isPending}
              error={state.fieldErrors.newPassword}
            />

            <PasswordField
              name="confirmPassword"
              label="Confirmar contraseña"
              placeholder="Escribe nuevamente la contraseña"
              disabled={isPending}
              error={state.fieldErrors.confirmPassword}
            />

            {state.status === "error" && state.message && (
              <p
                role="alert"
                className="rounded-lg bg-red-50 px-3 py-2 text-sm font-medium text-red-700"
              >
                {state.message}
              </p>
            )}
          </div>

          <footer className="flex justify-end gap-3 border-t border-slate-200 px-6 py-4">
            <button
              type="button"
              onClick={handleClose}
              disabled={isPending}
              className="h-10 rounded-lg border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
            >
              Cancelar
            </button>

            <button
              type="submit"
              disabled={isPending}
              className="inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-[var(--primary)] px-4 text-sm font-semibold text-white! transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {isPending && (
                <LoaderCircle
                  aria-hidden="true"
                  className="size-4 animate-spin"
                />
              )}

              {isPending ? "Actualizando..." : "Actualizar contraseña"}
            </button>
          </footer>
        </form>
      </section>
    </div>
  );
}

type PasswordFieldProps = {
  name: "newPassword" | "confirmPassword";
  label: string;
  placeholder: string;
  autoFocus?: boolean;
  disabled: boolean;
  error?: string;
};

function PasswordField({
  name,
  label,
  placeholder,
  autoFocus = false,
  disabled,
  error,
}: PasswordFieldProps) {
  return (
    <label className="block space-y-2">
      <span className="text-sm font-semibold text-slate-700">{label}</span>

      <input
        type="password"
        name={name}
        minLength={8}
        maxLength={72}
        autoComplete="new-password"
        placeholder={placeholder}
        autoFocus={autoFocus}
        required
        disabled={disabled}
        aria-invalid={Boolean(error)}
        className={`h-11 w-full rounded-lg border bg-white px-3 text-sm text-slate-950 outline-none transition placeholder:text-slate-400 focus:ring-2 disabled:bg-slate-100 ${
          error
            ? "border-red-400 focus:border-red-500 focus:ring-red-100"
            : "border-slate-300 focus:border-[var(--primary)] focus:ring-blue-100"
        }`}
      />

      {error && (
        <span className="block text-sm font-medium text-red-600">{error}</span>
      )}
    </label>
  );
}
