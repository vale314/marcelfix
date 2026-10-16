"use client";

import { LoaderCircle, X } from "lucide-react";
import { useRouter } from "next/navigation";
import {
  useActionState,
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  type FormEvent,
} from "react";

import {
  changeAdminPassword,
  type ChangeAdminPasswordState,
} from "@/features/admin/profile/actions/change-admin-password";
import { changeWorkshopPassword } from "@/features/admin/profile/actions/change-workshop-password";

type PasswordTarget = "admin" | "workshop";

const passwordPresentation = {
  admin: {
    title: "Cambiar contraseña",
    description: "Establece una nueva contraseña para acceder a MarcelFix Admin.",
  },
  workshop: {
    title: "Cambiar contraseña del taller",
    description:
      "Establece la contraseña que utilizarán los técnicos para ingresar al taller.",
  },
} as const;

const initialChangePasswordState: ChangeAdminPasswordState = {
  status: "idle",
  message: null,
  fieldErrors: {},
};

export function ChangePasswordModal({
  target = "admin",
}: { target?: PasswordTarget } = {}) {
  const [isOpen, setIsOpen] = useState(false);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const closeModal = useCallback(() => {
    setIsOpen(false);
  }, []);

  const handleSuccess = useCallback((message: string | null) => {
    setSuccessMessage(message ?? "Contraseña actualizada correctamente.");
    setIsOpen(false);
  }, []);

  return (
    <>
      <button
        type="button"
        onClick={() => {
          setSuccessMessage(null);
          setIsOpen(true);
        }}
        aria-haspopup="dialog"
        aria-label={passwordPresentation[target].title}
        className="inline-flex h-10 items-center justify-center rounded-lg border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
      >
        Cambiar contraseña
      </button>

      {successMessage && (
        <p role="status" className="mt-3 max-w-sm text-sm font-medium text-emerald-700">
          {successMessage}
        </p>
      )}

      {isOpen && (
        <ChangePasswordDialog
          target={target}
          onClose={closeModal}
          onSuccess={handleSuccess}
        />
      )}
    </>
  );
}

type ChangePasswordDialogProps = {
  target: PasswordTarget;
  onClose: () => void;
  onSuccess: (message: string | null) => void;
};

function ChangePasswordDialog({
  target,
  onClose,
  onSuccess,
}: ChangePasswordDialogProps) {
  const router = useRouter();
  const dialogId = useId();
  const submittingRef = useRef(false);
  const presentation = passwordPresentation[target];
  const titleId = `${dialogId}-password-title`;
  const descriptionId = `${dialogId}-password-description`;

  const [state, formAction, isPending] = useActionState(
    target === "workshop" ? changeWorkshopPassword : changeAdminPassword,
    initialChangePasswordState,
  );

  const handleClose = useCallback(() => {
    if (!isPending && !submittingRef.current) {
      onClose();
    }
  }, [isPending, onClose]);

  useEffect(() => {
    if (!isPending) {
      submittingRef.current = false;
    }
  }, [isPending, state]);

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    if (isPending || submittingRef.current) {
      event.preventDefault();
      return;
    }

    submittingRef.current = true;
  }

  useEffect(() => {
    if (state.status === "success") {
      router.refresh();
      onSuccess(state.message);
    }
  }, [onSuccess, router, state.message, state.status]);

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
        aria-labelledby={titleId}
        aria-describedby={descriptionId}
        className="w-full max-w-md rounded-2xl border border-slate-200 bg-white shadow-2xl"
      >
        <header className="flex items-start justify-between border-b border-slate-200 px-6 py-5">
          <h2
            id={titleId}
            className="text-xl font-semibold text-slate-950"
          >
            {presentation.title}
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

        <form action={formAction} onSubmit={handleSubmit}>
          <div className="space-y-5 px-6 py-6">
            <p
              id={descriptionId}
              className="text-sm leading-6 text-slate-500"
            >
              {presentation.description}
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

              {isPending ? "Actualizando..." : "Guardar cambios"}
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
