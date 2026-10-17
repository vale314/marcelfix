"use client";

import { LoaderCircle, X } from "lucide-react";
import { useEffect, useId, useRef, useState, type FormEvent } from "react";

import { createAdminCatalogEquipment } from "@/features/admin/equipment-catalog/actions/create-admin-catalog-equipment";
import { getAdminEquipmentBrands, getAdminEquipmentModels } from "@/features/admin/equipment-catalog/actions/search-admin-catalog-options";
import { useEquipmentCatalog } from "@/features/employee/reception/hooks/use-equipment-catalog";
import { CatalogAutocomplete, CATALOG_INPUT_CLASS_NAME } from "@/features/equipment-catalog/components/catalog-autocomplete";
import {
  cleanCatalogName, getCatalogNameKey, isCatalogName,
  type EquipmentCatalogOption, type SavedCatalogEquipment,
} from "@/features/equipment-catalog/lib/equipment-catalog";

const adminLoaders = { getBrands: getAdminEquipmentBrands, getModels: getAdminEquipmentModels };

type CreateAdminCatalogModalProps = {
  onClose: () => void;
  onSaved: (saved: SavedCatalogEquipment) => void;
};

export function CreateAdminCatalogModal({ onClose, onSaved }: CreateAdminCatalogModalProps) {
  const titleId = useId();
  const [mode, setMode] = useState<"existing" | "new">("existing");
  const [brand, setBrand] = useState<EquipmentCatalogOption | null>(null);
  const [brandQuery, setBrandQuery] = useState("");
  const [brandName, setBrandName] = useState("");
  const [modelName, setModelName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const pendingRef = useRef(false);
  const mountedRef = useRef(false);
  const dialogRef = useRef<HTMLElement>(null);
  const catalog = useEquipmentCatalog({
    brandId: brand?.id ?? "", brandQuery, modelQuery: modelName,
    enabled: mode === "existing" && !pending,
  }, adminLoaders);
  const existingModel = mode === "existing"
    ? catalog.models.options.find(option => getCatalogNameKey(option.name) === getCatalogNameKey(modelName)) : undefined;

  useEffect(() => {
    mountedRef.current = true;
    const previousFocus = document.activeElement;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    dialogRef.current?.querySelector<HTMLInputElement>('input[name="catalogBrand"]')?.focus();

    function handleKeyDown(event: globalThis.KeyboardEvent) {
      if (event.key === "Escape" && !pendingRef.current) {
        event.preventDefault(); onClose();
      } else if (event.key === "Tab") {
        const focusable = dialogRef.current?.querySelectorAll<HTMLElement>(
          'button:not(:disabled), input:not(:disabled), [tabindex="0"]',
        );
        const first = focusable?.[0];
        const last = focusable?.[focusable.length - 1];
        if (!first || !last) { event.preventDefault(); dialogRef.current?.focus(); return; }
        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault(); last?.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault(); first?.focus();
        }
      }
    }

    document.addEventListener("keydown", handleKeyDown);
    return () => {
      mountedRef.current = false;
      document.removeEventListener("keydown", handleKeyDown);
      document.body.style.overflow = previousOverflow;
      if (previousFocus instanceof HTMLElement && previousFocus.isConnected) previousFocus.focus();
    };
  }, [onClose]);

  function close() { if (!pendingRef.current) onClose(); }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pendingRef.current) return;
    const cleanedModel = cleanCatalogName(modelName);
    const cleanedBrand = cleanCatalogName(brandName);
    if (mode === "existing" && !brand) { setError("Selecciona una marca del catálogo."); return; }
    if (mode === "new" && !isCatalogName(cleanedBrand)) { setError("Ingresa una marca válida de hasta 120 caracteres."); return; }
    if (!isCatalogName(cleanedModel)) { setError("Ingresa un modelo válido de hasta 120 caracteres."); return; }
    pendingRef.current = true;
    setPending(true);
    setError(null);
    try {
      const result = await createAdminCatalogEquipment({
        modelName: cleanedModel,
        ...(mode === "existing" && brand ? { brandId: brand.id } : { brandName: cleanedBrand }),
      });
      if (!mountedRef.current) return;
      if (result.status === "success") onSaved(result.data);
      else setError(result.message);
    } catch {
      if (mountedRef.current) { setError("No fue posible confirmar el alta del equipo. Inténtalo nuevamente."); }
    } finally {
      pendingRef.current = false;
      if (mountedRef.current) setPending(false);
    }
  }

  return (
    <div role="presentation" className="fixed inset-0 z-50 grid place-items-center overflow-y-auto bg-slate-950/40 p-4 backdrop-blur-[2px]"
      onMouseDown={event => { if (event.target === event.currentTarget) close(); }}>
      <section ref={dialogRef} role="dialog" tabIndex={-1} aria-modal="true" aria-labelledby={titleId}
        className="my-auto w-full max-w-lg rounded-2xl border border-slate-200 bg-white shadow-2xl">
        <header className="flex items-start justify-between border-b border-slate-200 px-6 py-5">
          <h2 id={titleId} className="text-xl font-semibold text-slate-950">Agregar nuevo equipo</h2>
          <button type="button" onClick={close} disabled={pending} aria-label="Cerrar"
            className="grid size-9 place-items-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700 disabled:opacity-50">
            <X aria-hidden="true" className="size-5" />
          </button>
        </header>
        <form onSubmit={submit} autoComplete="off">
          <div className="space-y-5 px-6 py-5">
            <p className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm leading-6 text-amber-900">
              Antes de agregar un equipo, verifica que su marca y modelo no estén registrados en el catálogo para evitar duplicados.
            </p>
            <fieldset disabled={pending} className="space-y-4">
              <legend className="mb-2 text-sm font-semibold text-slate-700">Marca</legend>
              <div className="flex gap-2">
                {(["existing", "new"] as const).map(option => (
                  <button key={option} type="button" aria-pressed={mode === option}
                    onClick={() => { setMode(option); setError(null); }}
                    className={`min-h-10 flex-1 rounded-lg border px-3 py-2 text-sm font-semibold ${mode === option ? "border-blue-600 bg-blue-50 text-blue-700" : "border-slate-300 text-slate-600 hover:bg-slate-50"}`}>
                    {option === "existing" ? "Marca existente" : "Marca nueva"}
                  </button>
                ))}
              </div>
              {mode === "existing" ? (
                <CatalogAutocomplete label="Marca existente" name="catalogBrand" value={brand} query={brandQuery}
                  section={catalog.brands} disabled={pending} placeholder="Busca una marca…"
                  emptyMessage="No se encontraron marcas. Puedes registrar una marca nueva."
                  onQueryChange={query => { setBrandQuery(query); setBrand(null); setError(null); }}
                  onSelect={selected => { setBrand(selected); setBrandQuery(""); setError(null); }} />
              ) : (
                <label className="block space-y-2">
                  <span className="text-sm font-semibold text-slate-700">Nombre de la marca <span aria-hidden="true" className="text-red-500">*</span></span>
                  <input name="brandName" value={brandName} onChange={event => { setBrandName(event.target.value); setError(null); }}
                    required maxLength={120} placeholder="Ej. Samsung" data-autofocus className={CATALOG_INPUT_CLASS_NAME} />
                </label>
              )}
              <label className="block space-y-2">
                <span className="text-sm font-semibold text-slate-700">Modelo <span aria-hidden="true" className="text-red-500">*</span></span>
                <input name="modelName" value={modelName} onChange={event => { setModelName(event.target.value); setError(null); }}
                  required maxLength={120} placeholder="Ej. Galaxy S24 Ultra"
                  className={CATALOG_INPUT_CLASS_NAME} />
              </label>
              {existingModel && <p role="status" className="text-sm text-blue-700">Este modelo ya está registrado en esta marca.</p>}
            </fieldset>
            {error && <p role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</p>}
          </div>
          <footer className="flex justify-end gap-3 border-t border-slate-200 px-6 py-4">
            <button type="button" onClick={close} disabled={pending} className="rounded-lg border border-slate-300 px-4 py-2.5 text-sm font-semibold text-slate-700 disabled:opacity-50">Cancelar</button>
            <button type="submit" disabled={pending} className="inline-flex items-center gap-2 rounded-lg bg-[var(--primary)] px-4 py-2.5 text-sm font-semibold text-white! disabled:opacity-60">
              {pending && <LoaderCircle aria-hidden="true" className="size-4 animate-spin" />}
              {pending ? "Guardando…" : "Guardar equipo"}
            </button>
          </footer>
        </form>
      </section>
    </div>
  );
}
