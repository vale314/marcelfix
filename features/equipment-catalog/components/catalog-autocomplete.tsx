"use client";

import { Check, ChevronDown, LoaderCircle } from "lucide-react";
import { useEffect, useId, useRef, useState, type KeyboardEvent } from "react";

import type { EquipmentCatalogSection } from "@/features/employee/reception/hooks/use-equipment-catalog";
import type { EquipmentCatalogOption } from "@/features/equipment-catalog/lib/equipment-catalog";

export const CATALOG_INPUT_CLASS_NAME =
  "h-11 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-950 outline-none transition placeholder:text-slate-400 focus:border-[var(--primary)] focus:ring-2 focus:ring-blue-100";

type CatalogAutocompleteProps = {
  label: string;
  name: string;
  value: EquipmentCatalogOption | null;
  query: string;
  section: EquipmentCatalogSection;
  disabled?: boolean;
  placeholder: string;
  hint?: string;
  emptyMessage: string;
  onQueryChange: (query: string) => void;
  onSelect: (option: EquipmentCatalogOption) => void;
};

export function CatalogAutocomplete({
  label, name, value, query, section, disabled = false,
  placeholder, hint, emptyMessage, onQueryChange, onSelect,
}: CatalogAutocompleteProps) {
  const id = useId();
  const listId = `${id}-options`;
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const [isOpen, setIsOpen] = useState(false);
  const [activeChoice, setActiveChoice] = useState<{ text: string; id: string } | null>(null);
  const text = value?.name ?? query;
  const expanded = isOpen && !disabled;
  const activeIndex = activeChoice?.text === text
    ? section.options.findIndex(option => option.id === activeChoice.id) : -1;
  const descriptions = [hint ? `${id}-hint` : null, section.error ? `${id}-error` : null]
    .filter(Boolean).join(" ") || undefined;

  useEffect(() => {
    if (expanded && activeIndex >= 0) {
      listRef.current?.children.item(activeIndex)?.scrollIntoView({ block: "nearest" });
    }
  }, [expanded, activeIndex]);

  function choose(option: EquipmentCatalogOption) {
    onSelect(option);
    setIsOpen(false);
    setActiveChoice(null);
    inputRef.current?.focus();
  }

  function handleKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.nativeEvent.isComposing || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      setIsOpen(true);
      if (section.options.length) {
        const next = event.key === "ArrowDown"
          ? Math.min(activeIndex + 1, section.options.length - 1)
          : activeIndex < 0 ? section.options.length - 1 : Math.max(0, activeIndex - 1);
        setActiveChoice({ text, id: section.options[next].id });
      }
    } else if (event.key === "Enter" && expanded) {
      event.preventDefault();
      const option = section.options[activeIndex];
      if (option) choose(option);
    } else if (event.key === "Escape" && expanded) {
      event.preventDefault();
      event.stopPropagation();
      setIsOpen(false);
      setActiveChoice(null);
    }
  }

  return (
    <div className="min-w-0" onBlur={event => {
      if (!(event.relatedTarget instanceof Node) || !event.currentTarget.contains(event.relatedTarget)) {
        setIsOpen(false);
        setActiveChoice(null);
      }
    }}>
      <label htmlFor={id} className="text-sm font-semibold text-slate-700">
        {label}<span aria-hidden="true" className="ml-1 text-red-500">*</span>
      </label>
      <div className="relative mt-2">
        <input
          ref={inputRef} id={id} name={name} type="text" role="combobox"
          aria-autocomplete="list" aria-haspopup="listbox" aria-expanded={expanded}
          aria-controls={listId} aria-required="true" aria-describedby={descriptions}
          aria-activedescendant={expanded && activeIndex >= 0 ? `${listId}-${activeIndex}` : undefined}
          value={text} disabled={disabled} required maxLength={120} autoComplete="off" spellCheck={false}
          placeholder={placeholder}
          onFocus={() => { setIsOpen(true); section.refresh(); }}
          onClick={() => setIsOpen(true)} onKeyDown={handleKeyDown}
          onChange={event => { onQueryChange(event.target.value); setIsOpen(true); setActiveChoice(null); }}
          className={`${CATALOG_INPUT_CLASS_NAME} pr-10 disabled:cursor-not-allowed disabled:bg-slate-50 disabled:text-slate-400`}
        />
        {section.isLoading
          ? <LoaderCircle aria-hidden="true" className="pointer-events-none absolute right-3 top-3.5 size-4 animate-spin text-blue-600" />
          : <ChevronDown aria-hidden="true" className="pointer-events-none absolute right-3 top-3.5 size-4 text-slate-400" />}
        {expanded && (
          <div className="absolute inset-x-0 top-full z-30 mt-2 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-lg">
            <ul ref={listRef} id={listId} role="listbox" aria-label={label} className="max-h-60 overflow-y-auto py-1">
              {section.options.map((option, index) => (
                <li key={option.id} id={`${listId}-${index}`} role="option" tabIndex={-1}
                  aria-selected={index === activeIndex || (activeIndex < 0 && option.id === value?.id)}
                  onMouseDown={event => event.preventDefault()}
                  onMouseEnter={() => setActiveChoice({ text, id: option.id })}
                  onClick={() => choose(option)}
                  onKeyDown={event => {
                    if (event.key === "Enter" || event.key === " ") { event.preventDefault(); choose(option); }
                  }}
                  className={`flex cursor-pointer items-center justify-between gap-3 px-3 py-2.5 text-sm ${index === activeIndex ? "bg-blue-50 text-blue-700" : "text-slate-700 hover:bg-slate-50"}`}>
                  <span className="min-w-0 break-words">{option.name}</span>
                  {option.id === value?.id && <Check aria-hidden="true" className="size-4 shrink-0 text-blue-600" />}
                </li>
              ))}
            </ul>
            {section.options.length === 0 && (
              <p role="status" className="px-3 py-3 text-sm text-slate-500">
                {section.isLoading ? "Buscando opciones…" : section.error ? "No fue posible completar la consulta." : emptyMessage}
              </p>
            )}
            {section.hasNext && !section.error && (
              <div className="border-t border-slate-100 p-2">
                <button type="button" onClick={section.loadMore} disabled={section.isLoading}
                  className="h-9 w-full rounded-lg text-sm font-semibold text-blue-700 hover:bg-blue-50 disabled:text-slate-400">
                  {section.isLoading ? "Cargando…" : "Cargar más opciones"}
                </button>
              </div>
            )}
          </div>
        )}
      </div>
      {hint && <p id={`${id}-hint`} className="mt-2 text-xs leading-5 text-slate-500">{hint}</p>}
      {section.error && (
        <div className="mt-2">
          <p id={`${id}-error`} role="alert" className="text-xs leading-5 text-amber-700">{section.error}</p>
          <button type="button" onClick={section.retry} disabled={section.isLoading}
            className="mt-1 text-xs font-semibold text-blue-700 hover:underline disabled:text-slate-400">Reintentar consulta</button>
        </div>
      )}
    </div>
  );
}
