"use client";

import { ArrowLeft, CircleCheckBig, Plus, Wrench } from "lucide-react";
import Link from "next/link";

export type CreatedReceptionResult = {
  folioId: string;
  folio: string;
  repairs: Array<{
    repairId: string;
    subfolio: string;
    repairTypeName: string;
  }>;
};

type ReceptionSuccessProps = {
  branchName: string;
  result: CreatedReceptionResult;
  onStartNewReception: () => void;
};

export function ReceptionSuccess({
  branchName,
  result,
  onStartNewReception,
}: ReceptionSuccessProps) {
  return (
    <section className="mx-auto max-w-3xl rounded-2xl border border-emerald-200 bg-white p-8 text-center shadow-sm">
      <div className="mx-auto grid size-16 place-items-center rounded-full bg-emerald-50 text-emerald-600">
        <CircleCheckBig
          aria-hidden="true"
          className="size-9"
          strokeWidth={1.8}
        />
      </div>

      <h1 className="mt-6 text-2xl font-bold tracking-tight text-slate-950">
        Recepción registrada correctamente
      </h1>

      <p className="mx-auto mt-2 max-w-xl text-sm leading-6 text-slate-500">
        El equipo, sus reparaciones y la información de recepción fueron
        guardados correctamente.
      </p>

      <div className="mt-7 rounded-2xl border border-blue-200 bg-blue-50 px-6 py-5">
        <p className="text-xs font-semibold uppercase tracking-wide text-blue-600">
          Folio del equipo
        </p>

        <p className="mt-2 font-mono text-3xl font-bold tracking-wide text-blue-950">
          {result.folio}
        </p>

        <div className="mt-4 flex items-center justify-center gap-2 text-sm text-blue-700">
          <span>{branchName}</span>
          <span aria-hidden="true">·</span>
          <span className="font-semibold">En sucursal</span>
        </div>
      </div>

      <div className="mt-7 text-left">
        <div className="flex items-center gap-2">
          <Wrench
            aria-hidden="true"
            className="size-5 text-slate-500"
            strokeWidth={1.8}
          />

          <h2 className="font-semibold text-slate-950">
            Reparaciones registradas
          </h2>
        </div>

        <div className="mt-3 overflow-hidden rounded-xl border border-slate-200">
          {result.repairs.map((repair, index) => (
            <div
              key={repair.repairId}
              className={`flex items-center justify-between gap-5 px-5 py-4 ${
                index < result.repairs.length - 1
                  ? "border-b border-slate-200"
                  : ""
              }`}
            >
              <div>
                <p className="text-sm font-semibold text-slate-950">
                  {repair.repairTypeName}
                </p>

                <p className="mt-1 text-xs text-slate-500">
                  Reparación {String(index + 1).padStart(2, "0")}
                </p>
              </div>

              <span className="font-mono text-sm font-semibold text-blue-700">
                {repair.subfolio}
              </span>
            </div>
          ))}
        </div>
      </div>

      <p className="mt-6 rounded-lg bg-slate-50 px-4 py-3 text-sm text-slate-600">
        Conserva el folio principal para consultar y dar seguimiento al equipo.
      </p>

      <footer className="mt-7 flex justify-center gap-3">
        <Link
          href="/empleado"
          className="inline-flex h-11 items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
        >
          <ArrowLeft aria-hidden="true" className="size-4" strokeWidth={1.8} />
          Volver al inicio
        </Link>

        <button
          type="button"
          onClick={onStartNewReception}
          className="inline-flex h-11 items-center justify-center gap-2 rounded-lg bg-[var(--primary)] px-5 text-sm font-semibold text-white! transition hover:opacity-90"
        >
          <Plus aria-hidden="true" className="size-4" strokeWidth={1.8} />
          Nueva recepción
        </button>
      </footer>
    </section>
  );
}
