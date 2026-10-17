"use client";

import { LoaderCircle, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useActionState, useEffect, useId, useRef, useState } from "react";

import { updateCatalogEntry, type UpdateCatalogEntryState } from "@/features/admin/equipment-catalog/actions/update-catalog-entry";
import type { AdminCatalogEntry } from "@/features/admin/equipment-catalog/lib/catalog";
import { CATALOG_INPUT_CLASS_NAME } from "@/features/equipment-catalog/components/catalog-autocomplete";

const initialState: UpdateCatalogEntryState = { status: "idle", message: null };

export function EditCatalogModal({ entry, onClose, onSaved }: {
  entry: AdminCatalogEntry;
  onClose: () => void;
  onSaved: (message: string) => void;
}) {
  const router = useRouter();
  const titleId = useId();
  const dialogRef = useRef<HTMLElement>(null);
  const pendingRef = useRef(false);
  const [name, setName] = useState(entry.name);
  const [isActive, setIsActive] = useState(entry.isActive);
  const [state, formAction, isPending] = useActionState(updateCatalogEntry, initialState);
  const isBrand = entry.kind === "brand";

  useEffect(() => {
    if (!isPending) pendingRef.current = false;
    if (state.status === "success") {
      onSaved(state.message ?? "Cambios guardados correctamente.");
      router.refresh();
    }
  }, [isPending, onSaved, router, state]);

  useEffect(() => {
    const previousFocus = document.activeElement;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    dialogRef.current?.querySelector<HTMLInputElement>('input[name="name"]')?.focus();
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        event.preventDefault();
        if (!pendingRef.current) onClose();
      } else if (event.key === "Tab") {
        const options = dialogRef.current?.querySelectorAll<HTMLElement>('button:not([disabled]), input:not([disabled]):not([type="hidden"]), [tabindex="0"]');
        const first = options?.[0];
        const last = options?.[options.length - 1];
        if (!first || !last) { event.preventDefault(); dialogRef.current?.focus(); return; }
        if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last?.focus(); }
        else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus(); }
      }
    }
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      document.body.style.overflow = previousOverflow;
      if (previousFocus instanceof HTMLElement && previousFocus.isConnected) previousFocus.focus();
    };
  }, [onClose]);

  function close() { if (!pendingRef.current && !isPending) onClose(); }

  return (
    <div role="presentation" className="fixed inset-0 z-50 grid place-items-center overflow-y-auto bg-slate-950/40 p-4 backdrop-blur-[2px]"
      onMouseDown={event => { if (event.target === event.currentTarget) close(); }}>
      <section ref={dialogRef} role="dialog" tabIndex={-1} aria-modal="true" aria-labelledby={titleId}
        className="my-auto w-full max-w-lg rounded-2xl border border-slate-200 bg-white shadow-2xl">
        <header className="flex items-start justify-between border-b border-slate-200 px-6 py-5">
          <h2 id={titleId} className="text-xl font-semibold text-slate-950">{isBrand ? "Editar marca" : "Editar modelo"}</h2>
          <button type="button" aria-label="Cerrar" onClick={close} disabled={isPending}
            className="grid size-9 place-items-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700 disabled:opacity-50">
            <X aria-hidden="true" className="size-5" />
          </button>
        </header>
        <form action={formAction} onSubmit={() => { pendingRef.current = true; }}>
          <input type="hidden" name="id" value={entry.id} />
          <input type="hidden" name="kind" value={entry.kind} />
          <input type="hidden" name="updatedAt" value={entry.updatedAt} />
          <div className="space-y-5 px-6 py-5">
            {!isBrand && (
              <div className="rounded-lg bg-slate-50 p-3 text-sm text-slate-600">
                <span className="font-semibold">Marca:</span> {entry.brandName}
                {!entry.brandIsActive && <p className="mt-1 text-amber-700">La marca está inactiva; sus modelos no aparecen en recepción.</p>}
              </div>
            )}
            <label className="block space-y-2">
              <span className="text-sm font-semibold text-slate-700">{isBrand ? "Nombre de la marca" : "Nombre del modelo"}</span>
              <input name="name" type="text" value={name} onChange={event => setName(event.target.value)} required maxLength={120}
                disabled={isPending} autoComplete="off" className={`${CATALOG_INPUT_CLASS_NAME} disabled:bg-slate-50`} />
            </label>
            <fieldset disabled={isPending}>
              <legend className="text-sm font-semibold text-slate-700">Estado</legend>
              <div className="mt-2 flex gap-3">
                {[true, false].map(active => (
                  <label key={String(active)} className="cursor-pointer">
                    <input type="radio" name="isActive" value={String(active)} checked={isActive === active} disabled={isPending}
                      onChange={() => setIsActive(active)} className="peer sr-only" />
                    <span className={`inline-flex min-h-10 items-center rounded-lg border px-4 text-sm font-semibold peer-focus-visible:ring-2 peer-focus-visible:ring-primary ${isActive === active ? "border-blue-600 bg-blue-50 text-blue-700" : "border-slate-300 text-slate-600"}`}>
                      {active ? (isBrand ? "Activa" : "Activo") : (isBrand ? "Inactiva" : "Inactivo")}
                    </span>
                  </label>
                ))}
              </div>
              <p className="mt-3 text-xs leading-5 text-slate-500">
                {isBrand ? "Una marca inactiva y sus modelos dejan de aparecer en nuevas recepciones." : "Un modelo inactivo deja de aparecer en nuevas recepciones."}
              </p>
            </fieldset>
            {state.status === "error" && state.message && <p role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">{state.message}</p>}
          </div>
          <footer className="flex justify-end gap-3 border-t border-slate-200 px-6 py-4">
            <button type="button" onClick={close} disabled={isPending}
              className="h-11 rounded-lg border border-slate-300 px-4 text-sm font-semibold text-slate-700 disabled:opacity-50">Cancelar</button>
            <button type="submit" disabled={isPending}
              className="inline-flex h-11 items-center gap-2 rounded-lg bg-[var(--primary)] px-4 text-sm font-semibold text-white! disabled:opacity-60">
              {isPending && <LoaderCircle aria-hidden="true" className="size-4 animate-spin" />}
              {isPending ? "Guardando…" : "Guardar cambios"}
            </button>
          </footer>
        </form>
      </section>
    </div>
  );
}
