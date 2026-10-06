"use client";

import { LoaderCircle, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useActionState, useCallback, useEffect, useState } from "react";

import {
  changeTechnicianNip,
  type ChangeTechnicianNipState,
} from "@/features/admin/technicians/actions/change-technician-nip";

const initialChangeTechnicianNipState: ChangeTechnicianNipState = {
  status: "idle",
  message: null,
  fieldErrors: {},
};

type ChangeTechnicianNipModalProps = {
  technicianId: string;
};

export function ChangeTechnicianNipModal({
  technicianId,
}: ChangeTechnicianNipModalProps) {
  const [isOpen, setIsOpen] = useState(false);

  const closeModal = useCallback(() => {
    setIsOpen(false);
  }, []);

  return (
    <>
      <button
        type="button"
        onClick={() => setIsOpen(true)}
        className="text-sm font-semibold text-[var(--primary)] transition hover:underline"
      >
        Cambiar NIP
      </button>

      {isOpen && (
        <ChangeTechnicianNipDialog
          technicianId={technicianId}
          onClose={closeModal}
        />
      )}
    </>
  );
}

type ChangeTechnicianNipDialogProps = ChangeTechnicianNipModalProps & {
  onClose: () => void;
};

function ChangeTechnicianNipDialog({
  technicianId,
  onClose,
}: ChangeTechnicianNipDialogProps) {
  const router = useRouter();

  const [state, formAction, isPending] = useActionState(
    changeTechnicianNip,
    initialChangeTechnicianNipState,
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
        aria-labelledby="change-technician-nip-title"
        aria-describedby="change-technician-nip-description"
        className="w-full max-w-md rounded-2xl border border-slate-200 bg-white shadow-2xl"
      >
        <header className="flex items-start justify-between border-b border-slate-200 px-6 py-5">
          <h2
            id="change-technician-nip-title"
            className="text-xl font-semibold text-slate-950"
          >
            Cambiar NIP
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
            <input type="hidden" name="technicianId" value={technicianId} />

            <p
              id="change-technician-nip-description"
              className="text-sm leading-6 text-slate-500"
            >
              Establece un nuevo NIP para este técnico. El NIP anterior dejará
              de ser válido.
            </p>

            <NipField
              name="newNip"
              label="Nuevo NIP"
              placeholder="Escribe un código numérico (ej. 1234)"
              autoFocus
              disabled={isPending}
              error={state.fieldErrors.newNip}
            />

            <NipField
              name="confirmNip"
              label="Confirmar nuevo NIP"
              placeholder="Confirma el código numérico"
              disabled={isPending}
              error={state.fieldErrors.confirmNip}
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

              {isPending ? "Actualizando..." : "Actualizar NIP"}
            </button>
          </footer>
        </form>
      </section>
    </div>
  );
}

type NipFieldProps = {
  name: "newNip" | "confirmNip";
  label: string;
  placeholder: string;
  autoFocus?: boolean;
  disabled: boolean;
  error?: string;
};

function NipField({
  name,
  label,
  placeholder,
  autoFocus = false,
  disabled,
  error,
}: NipFieldProps) {
  return (
    <label className="block space-y-2">
      <span className="text-sm font-semibold text-slate-700">{label}</span>

      <input
        type="password"
        name={name}
        inputMode="numeric"
        pattern="[0-9]{4}"
        maxLength={4}
        autoComplete="new-password"
        placeholder={placeholder}
        autoFocus={autoFocus}
        required
        disabled={disabled}
        aria-invalid={Boolean(error)}
        onInput={(event) => {
          event.currentTarget.value = event.currentTarget.value
            .replace(/\D/g, "")
            .slice(0, 4);
        }}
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
