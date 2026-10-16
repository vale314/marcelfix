"use client";

import { RefreshCw } from "lucide-react";
import { useRouter } from "next/navigation";

export function EmployeeAuditsRefresh() {
  const router = useRouter();

  return (
    <button
      type="button"
      onClick={() => router.refresh()}
      className="inline-flex min-h-10 items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-600 transition hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
    >
      <RefreshCw aria-hidden="true" className="size-4" />
      Actualizar auditoría
    </button>
  );
}
