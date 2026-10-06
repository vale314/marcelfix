"use client";

import { CircleX, Plus } from "lucide-react";
import {
  useActionState,
  useCallback,
  useEffect,
  useRef,
  useState,
  type MouseEvent,
} from "react";
import { useRouter } from "next/navigation";

import {
  createEmployee,
  type CreateEmployeeState,
} from "@/features/admin/employees/actions/create-employee";

const initialState: CreateEmployeeState = {
  status: "idle",
  message: null,
  fieldErrors: {},
};

type CreateEmployeeDialogProps = {
  onClose: () => void;
  onCreated: () => void;
};

function CreateEmployeeDialog({
  onClose,
  onCreated,
}: CreateEmployeeDialogProps) {
  const [state, formAction, isPending] = useActionState(
    createEmployee,
    initialState,
  );

  useEffect(() => {
    const previousOverflow = document.body.style.overflow;

    document.body.style.overflow = "hidden";

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape" && !isPending) {
        onClose();
      }
    }

    document.addEventListener("keydown", handleKeyDown);

    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [isPending, onClose]);

  useEffect(() => {
    if (state.status === "success") {
      onCreated();
    }
  }, [state.status, onCreated]);

  function handleBackdropClick(event: MouseEvent<HTMLDivElement>) {
    if (event.target === event.currentTarget && !isPending) {
      onClose();
    }
  }

  return (
    <div
      role="presentation"
      onMouseDown={handleBackdropClick}
      className="fixed inset-0 z-50 grid place-items-center bg-slate-950/40 p-4"
    >
      <form
        action={formAction}
        role="dialog"
        aria-modal="true"
        aria-labelledby="create-employee-title"
        className="w-full max-w-[480px] overflow-hidden rounded-2xl bg-white shadow-2xl"
      >
        <header className="flex items-center justify-between border-b border-slate-200 px-6 py-5">
          <h2
            id="create-employee-title"
            className="text-xl font-bold text-slate-950"
          >
            Nuevo empleado
          </h2>

          <button
            type="button"
            onClick={onClose}
            disabled={isPending}
            aria-label="Cerrar"
            className="rounded-lg text-slate-500 transition hover:text-slate-900 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <CircleX aria-hidden="true" className="size-5" />
          </button>
        </header>

        <div className="space-y-5 px-6 py-6">
          <div>
            <label
              htmlFor="employee-name"
              className="mb-2 block text-sm font-semibold text-slate-700"
            >
              Nombre completo
            </label>

            <input
              id="employee-name"
              name="name"
              type="text"
              autoComplete="name"
              autoFocus
              aria-invalid={Boolean(state.fieldErrors.name)}
              aria-describedby={
                state.fieldErrors.name ? "employee-name-error" : undefined
              }
              placeholder="Escribe el nombre completo"
              className="h-11 w-full rounded-lg border border-slate-200 px-3 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-[var(--primary)] focus:ring-2 focus:ring-blue-100"
            />

            {state.fieldErrors.name && (
              <p id="employee-name-error" className="mt-2 text-sm text-red-600">
                {state.fieldErrors.name}
              </p>
            )}
          </div>

          <div>
            <label
              htmlFor="employee-nip"
              className="mb-2 block text-sm font-semibold text-slate-700"
            >
              NIP de acceso
            </label>

            <input
              id="employee-nip"
              name="nip"
              type="password"
              inputMode="numeric"
              pattern="[0-9]{4}"
              minLength={4}
              maxLength={4}
              autoComplete="new-password"
              aria-invalid={Boolean(state.fieldErrors.nip)}
              aria-describedby={
                state.fieldErrors.nip
                  ? "employee-nip-error employee-nip-help"
                  : "employee-nip-help"
              }
              placeholder="Escribe un código numérico (ej. 1234)"
              onInput={(event) => {
                event.currentTarget.value = event.currentTarget.value
                  .replace(/\D/g, "")
                  .slice(0, 4);
              }}
              className="h-11 w-full rounded-lg border border-slate-200 px-3 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-[var(--primary)] focus:ring-2 focus:ring-blue-100"
            />

            {state.fieldErrors.nip && (
              <p id="employee-nip-error" className="mt-2 text-sm text-red-600">
                {state.fieldErrors.nip}
              </p>
            )}

            <p
              id="employee-nip-help"
              className="mt-2 text-xs leading-5 text-slate-500"
            >
              Este NIP identificará al empleado al registrar acciones dentro del
              sistema.
            </p>
          </div>

          {state.status === "error" && state.message && (
            <p
              role="alert"
              className="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700"
            >
              {state.message}
            </p>
          )}
        </div>

        <footer className="flex justify-end gap-3 border-t border-slate-200 bg-slate-50 px-6 py-5">
          <button
            type="button"
            onClick={onClose}
            disabled={isPending}
            className="h-10 rounded-lg border border-slate-200 bg-white px-5 text-sm font-semibold text-slate-600 transition hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-50"
          >
            Cancelar
          </button>

          <button
            type="submit"
            disabled={isPending}
            className="h-10 rounded-lg bg-[var(--primary)] px-5 text-sm font-semibold text-white! shadow-sm transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isPending ? "Creando..." : "Crear empleado"}
          </button>
        </footer>
      </form>
    </div>
  );
}

export function CreateEmployeeModal() {
  const router = useRouter();
  const triggerRef = useRef<HTMLButtonElement>(null);
  const [isOpen, setIsOpen] = useState(false);
  const [formVersion, setFormVersion] = useState(0);

  const closeModal = useCallback(() => {
    setIsOpen(false);
    setFormVersion((current) => current + 1);

    window.requestAnimationFrame(() => {
      triggerRef.current?.focus();
    });
  }, []);

  const handleCreated = useCallback(() => {
    router.refresh();
    closeModal();
  }, [closeModal, router]);

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        onClick={() => setIsOpen(true)}
        className="inline-flex h-10 items-center justify-center gap-2 self-start rounded-lg bg-[var(--primary)] px-4 text-sm font-semibold text-white! shadow-sm transition hover:opacity-90"
      >
        <Plus aria-hidden="true" className="size-4" strokeWidth={2.5} />
        Nuevo empleado
      </button>

      {isOpen && (
        <CreateEmployeeDialog
          key={formVersion}
          onClose={closeModal}
          onCreated={handleCreated}
        />
      )}
    </>
  );
}
