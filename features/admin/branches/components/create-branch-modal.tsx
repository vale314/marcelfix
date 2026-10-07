"use client";

import { LoaderCircle, Plus, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useActionState, useCallback, useEffect, useState } from "react";

import {
  createBranch,
  type CreateBranchState,
} from "@/features/admin/branches/actions/create-branch";

const initialCreateBranchState: CreateBranchState = {
  status: "idle",
  message: null,
  fieldErrors: {},
};

export function CreateBranchModal() {
  const [isOpen, setIsOpen] = useState(false);

  const closeModal = useCallback(() => {
    setIsOpen(false);
  }, []);

  return (
    <>
      <button
        type="button"
        onClick={() => setIsOpen(true)}
        className="inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-[var(--primary)] px-4 text-sm font-semibold text-white! shadow-sm transition hover:opacity-90"
      >
        <Plus aria-hidden="true" className="size-4" strokeWidth={2} />
        Nueva sucursal
      </button>

      {isOpen && <CreateBranchDialog onClose={closeModal} />}
    </>
  );
}

type CreateBranchDialogProps = {
  onClose: () => void;
};

function CreateBranchDialog({ onClose }: CreateBranchDialogProps) {
  const router = useRouter();

  const [state, formAction, isPending] = useActionState(
    createBranch,
    initialCreateBranchState,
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
        aria-labelledby="create-branch-title"
        className="w-full max-w-md rounded-2xl border border-slate-200 bg-white shadow-2xl"
      >
        <header className="flex items-start justify-between border-b border-slate-200 px-6 py-5">
          <div>
            <h2
              id="create-branch-title"
              className="text-xl font-semibold text-slate-950"
            >
              Nueva sucursal
            </h2>

            <p className="mt-1 text-sm text-slate-500">
              Registra la sucursal y su PIN de acceso.
            </p>
          </div>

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
            <label className="block space-y-2">
              <span className="text-sm font-semibold text-slate-700">
                Nombre de la sucursal
              </span>

              <input
                type="text"
                name="name"
                autoFocus
                required
                autoComplete="organization"
                disabled={isPending}
                aria-invalid={Boolean(state.fieldErrors.name)}
                placeholder="Ej. Sucursal Centro"
                className={`h-11 w-full rounded-lg border bg-white px-3 text-sm text-slate-950 outline-none transition placeholder:text-slate-400 focus:ring-2 disabled:bg-slate-100 ${
                  state.fieldErrors.name
                    ? "border-red-400 focus:border-red-500 focus:ring-red-100"
                    : "border-slate-300 focus:border-[var(--primary)] focus:ring-blue-100"
                }`}
              />

              {state.fieldErrors.name && (
                <span className="block text-sm font-medium text-red-600">
                  {state.fieldErrors.name}
                </span>
              )}
            </label>

            <label className="block space-y-2">
              <span className="text-sm font-semibold text-slate-700">
                Dirección
              </span>

              <input
                type="text"
                name="address"
                required
                autoComplete="street-address"
                disabled={isPending}
                aria-invalid={Boolean(state.fieldErrors.address)}
                placeholder="Escribe la dirección completa"
                className={`h-11 w-full rounded-lg border bg-white px-3 text-sm text-slate-950 outline-none transition placeholder:text-slate-400 focus:ring-2 disabled:bg-slate-100 ${
                  state.fieldErrors.address
                    ? "border-red-400 focus:border-red-500 focus:ring-red-100"
                    : "border-slate-300 focus:border-[var(--primary)] focus:ring-blue-100"
                }`}
              />

              {state.fieldErrors.address && (
                <span className="block text-sm font-medium text-red-600">
                  {state.fieldErrors.address}
                </span>
              )}
            </label>

            <label className="block space-y-2">
              <span className="text-sm font-semibold text-slate-700">
                PIN de acceso
              </span>

              <input
                type="password"
                name="pin"
                inputMode="numeric"
                pattern="[0-9]{4}"
                maxLength={4}
                required
                autoComplete="new-password"
                disabled={isPending}
                aria-invalid={Boolean(state.fieldErrors.pin)}
                placeholder="Escribe un PIN de 4 dígitos"
                onInput={(event) => {
                  event.currentTarget.value = event.currentTarget.value
                    .replace(/\D/g, "")
                    .slice(0, 4);
                }}
                className={`h-11 w-full rounded-lg border bg-white px-3 text-sm text-slate-950 outline-none transition placeholder:text-slate-400 focus:ring-2 disabled:bg-slate-100 ${
                  state.fieldErrors.pin
                    ? "border-red-400 focus:border-red-500 focus:ring-red-100"
                    : "border-slate-300 focus:border-[var(--primary)] focus:ring-blue-100"
                }`}
              />

              {state.fieldErrors.pin && (
                <span className="block text-sm font-medium text-red-600">
                  {state.fieldErrors.pin}
                </span>
              )}
            </label>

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

              {isPending ? "Guardando..." : "Crear sucursal"}
            </button>
          </footer>
        </form>
      </section>
    </div>
  );
}
