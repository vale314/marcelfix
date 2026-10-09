"use client";

import { useEffect, useRef, useState } from "react";
import { MapPin, Menu, X } from "lucide-react";

import { MarcelFixLogo } from "@/components/brand/marcel-fix-logo";
import { TechnicianNavigation } from "@/components/technician/technician-sidebar";

export function TechnicianHeader() {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const [menuIsOpen, setMenuIsOpen] = useState(false);

  function openMenu() {
    const dialog = dialogRef.current;

    if (!dialog || dialog.open) {
      return;
    }

    dialog.showModal();
    setMenuIsOpen(true);
    closeButtonRef.current?.focus();
  }

  function closeMenu() {
    dialogRef.current?.close();
  }

  useEffect(() => {
    if (!menuIsOpen) {
      return;
    }

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, [menuIsOpen]);

  useEffect(() => {
    const desktopQuery = window.matchMedia("(min-width: 1024px)");

    function closeOnDesktop() {
      if (desktopQuery.matches) {
        dialogRef.current?.close();
      }
    }

    desktopQuery.addEventListener("change", closeOnDesktop);

    return () => {
      desktopQuery.removeEventListener("change", closeOnDesktop);
    };
  }, []);

  return (
    <>
      <header className="fixed inset-x-0 top-0 z-30 flex h-16 items-center gap-3 border-b border-slate-200 bg-white px-4 lg:left-64 lg:px-8">
        <button
          type="button"
          onClick={openMenu}
          aria-label="Abrir menú del taller"
          aria-controls="technician-mobile-menu"
          aria-haspopup="dialog"
          aria-expanded={menuIsOpen}
          className="inline-flex size-10 items-center justify-center rounded-lg text-slate-600 transition-colors hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 lg:hidden"
        >
          <Menu aria-hidden="true" className="size-5" />
        </button>

        <p className="text-xl font-bold text-primary">Taller</p>
      </header>

      <dialog
        ref={dialogRef}
        id="technician-mobile-menu"
        aria-labelledby="technician-mobile-menu-title"
        onClose={() => setMenuIsOpen(false)}
        className="fixed inset-y-0 left-0 m-0 h-dvh max-h-none w-72 max-w-[85vw] border-0 bg-white p-0 text-slate-900 shadow-xl backdrop:bg-slate-900/40"
      >
        <div className="flex h-full flex-col">
          <div className="flex items-center justify-between gap-3 px-4 py-5">
            <MarcelFixLogo compact />

            <button
              ref={closeButtonRef}
              type="button"
              onClick={closeMenu}
              aria-label="Cerrar menú"
              className="inline-flex size-10 shrink-0 items-center justify-center rounded-lg text-slate-600 transition-colors hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
            >
              <X aria-hidden="true" className="size-5" />
            </button>
          </div>

          <h2 id="technician-mobile-menu-title" className="sr-only">
            Menú del taller
          </h2>

          <div className="flex-1 overflow-y-auto py-2">
            <TechnicianNavigation onNavigate={closeMenu} />
          </div>

          <div className="mx-4 border-t border-slate-200 px-2 py-5">
            <div className="flex items-center gap-3 text-sm text-slate-500">
              <MapPin aria-hidden="true" className="size-5 shrink-0" />
              <span>Taller Principal</span>
            </div>
          </div>
        </div>
      </dialog>
    </>
  );
}
