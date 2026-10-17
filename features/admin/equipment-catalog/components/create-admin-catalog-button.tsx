"use client";

import { Plus } from "lucide-react";
import { useRouter } from "next/navigation";
import { useCallback, useState } from "react";

import { CreateAdminCatalogModal } from "@/features/admin/equipment-catalog/components/create-admin-catalog-modal";
import type { SavedCatalogEquipment } from "@/features/equipment-catalog/lib/equipment-catalog";

export function CreateAdminCatalogButton() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const close = useCallback(() => setOpen(false), []);
  const saved = useCallback((equipment: SavedCatalogEquipment) => {
    setOpen(false);
    setMessage(equipment.modelCreated ? "Equipo agregado al catálogo." : "Este equipo ya existe en el catálogo.");
    router.refresh();
  }, [router]);

  return (
    <>
      <div className="space-y-3 sm:max-w-sm sm:shrink-0 sm:text-right">
        <button type="button" aria-haspopup="dialog" onClick={() => { setMessage(null); setOpen(true); }}
          className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-[var(--primary)] px-4 py-2.5 text-sm font-semibold text-white! transition hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2">
          <Plus aria-hidden="true" className="size-5" />
          Agregar nuevo equipo
        </button>
        {message && <p role="status" className="text-sm font-medium text-emerald-700">{message}</p>}
      </div>
      {open && <CreateAdminCatalogModal onClose={close} onSaved={saved} />}
    </>
  );
}
