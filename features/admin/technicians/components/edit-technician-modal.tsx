"use client";

import { LoaderCircle, Pencil, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useActionState, useCallback, useEffect, useState } from "react";

import {
  updateTechnician,
  type UpdateTechnicianState,
} from "@/features/admin/technicians/actions/update-technician";

const initialUpdateTechnicianState: UpdateTechnicianState = {
  status: "idle",
  message: null,
};

type EditTechnicianModalProps = {
  technicianId: string;
  technicianName: string;
  technicianIsActive: boolean;
};

export function EditTechnicianModal({
  technicianId,
  technicianName,
  technicianIsActive,
}: EditTechnicianModalProps) {
  const [isOpen, setIsOpen] = useState(false);

  const closeModal = useCallback(() => {
    setIsOpen(false);
  }, []);

  return (
    <>
      <button
        type="button"
        onClick={() => setIsOpen(true)}
        className="inline-flex h-10 items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-700 shadow-sm transition hover:bg-slate-50"
      >
        <Pencil aria-hidden="true" className="size-4" strokeWidth={1.8} />
        Editar técnico
      </button>

      {isOpen && (
        <EditTechnicianDialog
          technicianId={technicianId}
          technicianName={technicianName}
          technicianIsActive={technicianIsActive}
          onClose={closeModal}
        />
      )}
    </>
  );
}

type EditTechnicianDialogProps = EditTechnicianModalProps & {
  onClose: () => void;
};

function EditTechnicianDialog({
  technicianId,
  technicianName,
  technicianIsActive,
  onClose,
}: EditTechnicianDialogProps) {
  const router = useRouter();
  const [isActive, setIsActive] = useState(technicianIsActive);

  const [state, formAction, isPending] = useActionState(
    updateTechnician,
    initialUpdateTechnicianState,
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
        aria-labelledby="edit-technician-title"
        className="w-full max-w-md rounded-2xl border border-slate-200 bg-white shadow-2xl"
      >
        <header className="flex items-start justify-between border-b border-slate-200 px-6 py-5">
          <h2
            id="edit-technician-title"
            className="text-xl font-semibold text-slate-950"
          >
            Editar técnico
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
          <div className="space-y-6 px-6 py-6">
            <input type="hidden" name="technicianId" value={technicianId} />

            <label className="block space-y-2">
              <span className="text-sm font-semibold text-slate-700">
                Nombre completo
              </span>

              <input
                type="text"
                name="name"
                defaultValue={technicianName}
                autoFocus
                required
                autoComplete="name"
                disabled={isPending}
                className="h-11 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-950 outline-none transition focus:border-[var(--primary)] focus:ring-2 focus:ring-blue-100 disabled:bg-slate-100"
              />
            </label>

            <fieldset disabled={isPending}>
              <legend className="text-sm font-semibold text-slate-700">
                Estado
              </legend>

              <div className="mt-2 flex flex-wrap gap-3">
                <label className="cursor-pointer">
                  <input
                    type="radio"
                    name="isActive"
                    value="true"
                    checked={isActive}
                    onChange={() => setIsActive(true)}
                    className="sr-only"
                  />

                  <span
                    className={`inline-flex h-10 items-center gap-2 rounded-lg border px-4 text-sm font-semibold transition ${
                      isActive
                        ? "border-blue-600 bg-blue-50 text-blue-700"
                        : "border-slate-300 bg-white text-slate-600 hover:bg-slate-50"
                    }`}
                  >
                    <span
                      className={`size-2 rounded-full ${
                        isActive ? "bg-blue-600" : "bg-slate-400"
                      }`}
                    />
                    Activo
                  </span>
                </label>

                <label className="cursor-pointer">
                  <input
                    type="radio"
                    name="isActive"
                    value="false"
                    checked={!isActive}
                    onChange={() => setIsActive(false)}
                    className="sr-only"
                  />

                  <span
                    className={`inline-flex h-10 items-center gap-2 rounded-lg border px-4 text-sm font-semibold transition ${
                      !isActive
                        ? "border-blue-600 bg-blue-50 text-blue-700"
                        : "border-slate-300 bg-white text-slate-600 hover:bg-slate-50"
                    }`}
                  >
                    <span
                      className={`size-2 rounded-full ${
                        !isActive ? "bg-blue-600" : "bg-slate-400"
                      }`}
                    />
                    Inactivo
                  </span>
                </label>
              </div>
            </fieldset>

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

              {isPending ? "Guardando..." : "Guardar cambios"}
            </button>
          </footer>
        </form>
      </section>
    </div>
  );
}
