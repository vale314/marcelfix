"use client";

import { QrCode, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { startWorkshopCamera } from "@/features/technician/receiving/lib/workshop-camera";

type WorkshopReceiptScannerProps = {
  onDetected: (folio: string) => void;
  onClose: () => void;
};

export function WorkshopReceiptScanner({ onDetected, onClose }: WorkshopReceiptScannerProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const [message, setMessage] = useState("");

  useEffect(() => {
    const dialog = dialogRef.current;
    const video = videoRef.current;
    if (!dialog || !video) return;
    if (!dialog.open) dialog.showModal();
    const stop = startWorkshopCamera(video, onDetected, setMessage);
    return () => {
      stop();
      if (dialog.open) dialog.close();
    };
  }, [onDetected]);

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="workshop-scanner-title"
      aria-describedby="workshop-scanner-description"
      onCancel={(event) => { event.preventDefault(); onClose(); }}
      className="fixed inset-0 m-auto max-h-[90dvh] w-[calc(100%_-_2rem)] max-w-xl overflow-y-auto rounded-2xl border-0 bg-white p-0 text-slate-900 shadow-xl backdrop:bg-slate-950/50"
    >
      <header className="flex items-start justify-between gap-4 border-b border-slate-200 p-5">
        <div>
          <h2 id="workshop-scanner-title" className="flex items-center gap-2 text-lg font-bold"><QrCode aria-hidden="true" className="size-5 text-primary" /> Escanear equipo</h2>
          <p id="workshop-scanner-description" className="mt-2 text-sm text-slate-500">Apunta al QR o código de barras del manifiesto o de la etiqueta del equipo.</p>
        </div>
        <button type="button" onClick={onClose} aria-label="Cerrar escáner" className="grid size-9 shrink-0 place-items-center rounded-lg text-slate-500 hover:bg-slate-100"><X aria-hidden="true" className="size-5" /></button>
      </header>
      <div className="space-y-4 p-5">
        <div className="relative overflow-hidden rounded-xl bg-slate-950">
          <video ref={videoRef} autoPlay muted playsInline aria-label="Vista previa de la cámara" className="aspect-[4/3] w-full object-contain" />
          <div aria-hidden="true" className="pointer-events-none absolute inset-x-8 inset-y-12 rounded-xl border-2 border-white/80" />
        </div>
        <p aria-live="polite" className={`rounded-lg p-3 text-sm ${message ? "bg-amber-50 text-amber-800" : "bg-blue-50 text-blue-700"}`}>
          {message || "Buscando un folio MarcelFix. El código abrirá la revisión del equipo para confirmar la recepción."}
        </p>
        <button type="button" onClick={onClose} className="min-h-11 w-full rounded-lg border border-slate-300 px-4 text-sm font-semibold text-slate-700 hover:bg-slate-50">Cerrar y escribir el folio</button>
      </div>
    </dialog>
  );
}
