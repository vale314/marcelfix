"use client";

import {
  Camera,
  Check,
  ImageOff,
  Info,
  LockKeyhole,
  ScanEye,
} from "lucide-react";
import { useState } from "react";

import type {
  EmployeeFolioPhysicalCondition,
  EmployeeFolioReceptionPhoto,
} from "@/features/employee/repairs/lib/folio-physical-condition";

type EmployeeFolioPhysicalConditionProps = {
  folio: string;
  data: EmployeeFolioPhysicalCondition;
};

const dateFormatter = new Intl.DateTimeFormat("es-MX", {
  day: "2-digit",
  month: "short",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  timeZone: "America/Mexico_City",
});

function formatDate(value: string) {
  const date = new Date(value);

  return Number.isNaN(date.getTime())
    ? "Sin fecha"
    : dateFormatter.format(date);
}

function ReceptionPhoto({
  photo,
  order,
  folio,
}: {
  photo: EmployeeFolioReceptionPhoto | null;
  order: number;
  folio: string;
}) {
  const [failed, setFailed] = useState(false);
  const url = photo?.url;

  return (
    <figure>
      {url && !failed ? (
        <a
          href={url}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={`Abrir fotografía ${order} de ${folio}`}
          className="block aspect-[4/3] overflow-hidden rounded-lg border border-slate-200 bg-slate-100 transition hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={url}
            alt={`Fotografía ${order} del equipo ${folio} durante la recepción`}
            loading="lazy"
            decoding="async"
            onError={() => setFailed(true)}
            className="h-full w-full object-cover"
          />
        </a>
      ) : (
        <div className="flex aspect-[4/3] flex-col items-center justify-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 text-center">
          <ImageOff aria-hidden="true" className="size-6 text-slate-400" />

          <p className="text-xs leading-5 text-slate-500">
            {photo ? "Fotografía no disponible" : "Sin fotografía"}
          </p>
        </div>
      )}

      <figcaption className="mt-2 text-xs text-slate-500">
        Fotografía {order}
      </figcaption>
    </figure>
  );
}

export function EmployeeFolioPhysicalConditionView({
  folio,
  data,
}: EmployeeFolioPhysicalConditionProps) {
  const { inspection } = data;

  return (
    <div className="space-y-5">
      <div className="grid gap-5 xl:grid-cols-[1.2fr_1fr]">
        <section
          aria-labelledby="physical-inspection-title"
          className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6"
        >
          <ScanEye aria-hidden="true" className="size-5 text-primary" />

          <h2
            id="physical-inspection-title"
            className="mt-3 text-lg font-semibold text-slate-950"
          >
            Inspección visual
          </h2>

          <p className="mt-1 text-sm text-slate-500">
            Estado registrado durante la recepción del equipo.
          </p>

          {inspection ? (
            <>
              <div className="mt-5">
                <h3 className="text-sm font-semibold text-slate-700">
                  Daños visibles
                </h3>

                {inspection.damages.length > 0 ? (
                  <div className="mt-3 flex flex-wrap gap-2">
                    {inspection.damages.map((damage, index) => (
                      <span
                        key={`${damage}-${index}`}
                        className="inline-flex items-center gap-2 rounded-full border border-blue-200 bg-blue-50 px-3 py-2 text-sm font-medium text-blue-700"
                      >
                        <Check aria-hidden="true" className="size-4 shrink-0" />

                        {damage}
                      </span>
                    ))}
                  </div>
                ) : (
                  <p className="mt-3 inline-flex items-center gap-2 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm font-medium text-emerald-700">
                    <Check aria-hidden="true" className="size-4 shrink-0" />
                    Sin daños visibles registrados
                  </p>
                )}
              </div>

              <div className="mt-6">
                <h3 className="text-sm font-semibold text-slate-700">
                  Observaciones de recepción
                </h3>

                <p className="mt-2 whitespace-pre-wrap break-words rounded-lg border border-slate-200 bg-slate-50 px-4 py-3 text-sm leading-6 text-slate-600">
                  {inspection.observations?.trim()
                    ? inspection.observations
                    : "Sin observaciones adicionales."}
                </p>
              </div>

              <p className="mt-4 text-xs text-slate-500">
                Registrado el{" "}
                <time dateTime={inspection.recordedAt}>
                  {formatDate(inspection.recordedAt)}
                </time>
                .
              </p>
            </>
          ) : (
            <p className="mt-5 rounded-lg border border-slate-200 bg-slate-50 px-4 py-3 text-sm leading-6 text-slate-500">
              Este folio no tiene una inspección física de recepción registrada.
            </p>
          )}

          <div className="mt-5 flex items-start gap-2 rounded-lg bg-blue-50/60 px-3 py-3 text-xs leading-5 text-slate-500">
            <LockKeyhole
              aria-hidden="true"
              className="mt-0.5 size-4 shrink-0"
            />

            <p>Registro original de recepción · Información de solo lectura.</p>
          </div>
        </section>

        <section
          aria-labelledby="reception-photographs-title"
          className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6"
        >
          <Camera aria-hidden="true" className="size-5 text-primary" />

          <div className="mt-3 flex items-start justify-between gap-3">
            <h2
              id="reception-photographs-title"
              className="text-lg font-semibold text-slate-950"
            >
              Evidencia fotográfica de recepción
            </h2>

            <span className="shrink-0 rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-500">
              {data.photos.length}/4
            </span>
          </div>

          <p className="mt-1 text-sm text-slate-500">
            Fotografías originales capturadas al recibir el equipo.
          </p>

          {data.photosWarning && (
            <p
              role="status"
              className="mt-4 rounded-lg bg-amber-50 px-3 py-3 text-xs leading-5 text-amber-800"
            >
              {data.photosWarning}
            </p>
          )}

          <div className="mt-5 grid grid-cols-2 gap-3">
            {[1, 2, 3, 4].map((order) => {
              const photo =
                data.photos.find((item) => item.order === order) ?? null;

              return (
                <ReceptionPhoto
                  key={photo?.url ?? `photo-${order}`}
                  photo={photo}
                  order={order}
                  folio={folio}
                />
              );
            })}
          </div>

          {data.photos.length > 0 && (
            <p className="mt-4 text-xs text-slate-500">
              Haz clic en una fotografía para abrirla en tamaño completo.
            </p>
          )}
        </section>
      </div>

      <p className="flex items-start gap-2 px-1 text-xs leading-5 text-slate-500">
        <Info aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
        Esta información corresponde al estado físico registrado al momento de
        recibir el equipo.
      </p>
    </div>
  );
}
