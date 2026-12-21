"use client";

import {
  ArrowLeft,
  Barcode,
  CircleCheckBig,
  FileText,
  LoaderCircle,
  Plus,
  Printer,
  QrCode,
  Wrench,
} from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";

import {
  createReceptionCodeImage,
  openReceptionPdf,
  type ReceptionCodeImage,
  type ReceptionPrintDocument,
} from "@/features/employee/reception/lib/reception-printing";

import type { ReceptionQuotation } from "@/features/quotations/lib/reception-quotation";
import { getEmployeeFolioTicket } from "@/features/printing/actions/get-folio-ticket";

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
  quotation?: ReceptionQuotation;
  advanceAmount?: number;
  onStartNewReception: () => void;
};

const codeDocuments = [
  {
    kind: "barcode",
    title: "Código de barras",
    Icon: Barcode,
    buttonLabel: "Imprimir código",
  },
  {
    kind: "qr",
    title: "Código QR",
    Icon: QrCode,
    buttonLabel: "Imprimir QR",
  },
] as const;

export function ReceptionSuccess(props: ReceptionSuccessProps) {
  return <ReceptionSuccessContent key={props.result.folioId} {...props} />;
}

function ReceptionSuccessContent({
  branchName,
  result,
  onStartNewReception,
}: ReceptionSuccessProps) {
  const [codeImages, setCodeImages] = useState<
    Record<"qr" | "barcode", ReceptionCodeImage | null>
  >({
    qr: null,
    barcode: null,
  });

  const [isGeneratingCodes, setIsGeneratingCodes] = useState(true);
  const [openingDocument, setOpeningDocument] =
    useState<ReceptionPrintDocument | null>(null);
  const [printError, setPrintError] = useState<string | null>(null);

  const isOpeningDocument = openingDocument !== null;

  useEffect(() => {
    let active = true;

    async function prepareCodeImages() {
      const [qrResult, barcodeResult] = await Promise.allSettled([
        createReceptionCodeImage("qr", result.folio),
        createReceptionCodeImage("barcode", result.folio),
      ]);

      if (!active) {
        return;
      }

      setCodeImages({
        qr: qrResult.status === "fulfilled" ? qrResult.value : null,
        barcode:
          barcodeResult.status === "fulfilled" ? barcodeResult.value : null,
      });

      setIsGeneratingCodes(false);
    }

    void prepareCodeImages();

    return () => {
      active = false;
    };
  }, [result.folio]);

  async function handlePrint(kind: ReceptionPrintDocument) {
    if (isOpeningDocument) {
      return;
    }

    setOpeningDocument(kind);
    setPrintError(null);

    try {
      const basicData = {
        branchName,
        folio: result.folio,
        repairs: result.repairs,
      };
      await openReceptionPdf(kind, kind === "ticket" ? async () => {
        const ticket = await getEmployeeFolioTicket(result.folioId);
        if (ticket.status === "error") throw new Error(ticket.message);
        return { ...basicData, ticket: ticket.data };
      } : basicData);
    } catch (error) {
      console.error("Error al generar PDF de recepción:", error);

      setPrintError(
        error instanceof Error
          ? error.message
          : "No fue posible generar el PDF. Inténtalo nuevamente.",
      );
    } finally {
      setOpeningDocument(null);
    }
  }

  return (
    <section className="mx-auto max-w-3xl rounded-2xl border border-emerald-200 bg-white p-5 text-center shadow-sm sm:p-8">
      <div className="mx-auto grid size-16 place-items-center rounded-full bg-emerald-50 text-emerald-600">
        <CircleCheckBig
          aria-hidden="true"
          className="size-9"
          strokeWidth={1.8}
        />
      </div>

      <h1 className="mt-6 text-2xl font-bold tracking-tight text-slate-950">
        Recepción registrada correctamente · impresión disponible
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
              className={[
                "flex flex-wrap items-center justify-between gap-3 px-5 py-4",
                index < result.repairs.length - 1
                  ? "border-b border-slate-200"
                  : "",
              ].join(" ")}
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

      <div className="mt-7 text-left">
        <div className="flex items-center gap-2">
          <Printer
            aria-hidden="true"
            className="size-5 text-slate-500"
            strokeWidth={1.8}
          />

          <h2 className="font-semibold text-slate-950">Imprimir documentos</h2>
        </div>

        <p className="mt-2 text-sm text-slate-500">
          Abre cada PDF para imprimir desde el visor.
        </p>

        {printError && (
          <p
            role="alert"
            className="mt-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
          >
            {printError}
          </p>
        )}

        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          {codeDocuments.map(({ kind, title, Icon, buttonLabel }) => {
            const image = codeImages[kind];
            const isOpening = openingDocument === kind;

            return (
              <article
                key={kind}
                className="rounded-xl border border-slate-200 bg-white p-5"
              >
                <div className="flex items-center justify-center gap-2">
                  <Icon
                    aria-hidden="true"
                    className="size-5 text-slate-500"
                    strokeWidth={1.8}
                  />

                  <h3 className="text-sm font-semibold text-slate-950">
                    {title}
                  </h3>
                </div>

                <div className="mt-4 flex h-52 items-center justify-center px-3">
                  {image ? (
                    <Image
                      src={image.dataUrl}
                      alt={title + " del folio " + result.folio}
                      width={image.width}
                      height={image.height}
                      unoptimized
                      className={
                        kind === "qr"
                          ? "size-44 object-contain"
                          : "h-auto max-h-24 w-auto max-w-full object-contain"
                      }
                    />
                  ) : isGeneratingCodes ? (
                    <div
                      role="status"
                      className="flex items-center gap-2 text-sm text-slate-500"
                    >
                      <LoaderCircle
                        aria-hidden="true"
                        className="size-4 animate-spin"
                      />
                      Generando código...
                    </div>
                  ) : (
                    <p className="text-center text-sm text-slate-500">
                      Vista previa no disponible. Puedes intentar abrir el PDF.
                    </p>
                  )}
                </div>

                <p className="mb-4 text-center font-mono text-sm font-semibold text-slate-700">
                  {result.folio}
                </p>

                <button
                  type="button"
                  disabled={isOpeningDocument}
                  onClick={() => {
                    void handlePrint(kind);
                  }}
                  className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 disabled:cursor-wait disabled:opacity-60"
                >
                  {isOpening ? (
                    <LoaderCircle
                      aria-hidden="true"
                      className="size-4 animate-spin"
                    />
                  ) : (
                    <Printer
                      aria-hidden="true"
                      className="size-4"
                      strokeWidth={1.8}
                    />
                  )}

                  {isOpening ? "Generando PDF..." : buttonLabel}
                </button>
              </article>
            );
          })}
        </div>

        <article className="mt-4 rounded-xl border border-blue-200 bg-blue-50/50 p-5">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-3">
              <FileText
                aria-hidden="true"
                className="mt-0.5 size-5 shrink-0 text-blue-600"
                strokeWidth={1.8}
              />

              <div>
                <h3 className="text-sm font-semibold text-slate-950">
                  Ticket interno del equipo
                </h3>

                <p className="mt-1 text-sm text-slate-500">
                  Identificación para la caja, con datos del equipo y ambos códigos.
                </p>
              </div>
            </div>

            <button
              type="button"
              disabled={isOpeningDocument}
              onClick={() => {
                void handlePrint("ticket");
              }}
              className="inline-flex h-10 shrink-0 items-center justify-center gap-2 rounded-lg border border-blue-300 bg-white px-4 text-sm font-semibold text-blue-700 transition hover:bg-blue-50 disabled:cursor-wait disabled:opacity-60"
            >
              {openingDocument === "ticket" ? (
                <LoaderCircle
                  aria-hidden="true"
                  className="size-4 animate-spin"
                />
              ) : (
                <Printer
                  aria-hidden="true"
                  className="size-4"
                  strokeWidth={1.8}
                />
              )}

              {openingDocument === "ticket"
                ? "Generando PDF..."
                : "Imprimir ticket"}
            </button>
          </div>
        </article>
      </div>

      <p className="mt-6 rounded-lg bg-slate-50 px-4 py-3 text-sm text-slate-600">
        Conserva el folio principal para consultar y dar seguimiento al equipo.
      </p>

      <footer className="mt-7 flex flex-col justify-center gap-3 sm:flex-row">
        <Link
          href="/empleado"
          className="inline-flex h-11 items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
        >
          <ArrowLeft aria-hidden="true" className="size-4" strokeWidth={1.8} />
          Volver al inicio
        </Link>

        <button
          type="button"
          disabled={isOpeningDocument}
          onClick={onStartNewReception}
          className="inline-flex h-11 items-center justify-center gap-2 rounded-lg bg-[var(--primary)] px-5 text-sm font-semibold text-white! transition hover:opacity-90 disabled:cursor-wait disabled:opacity-60"
        >
          <Plus aria-hidden="true" className="size-4" strokeWidth={1.8} />
          Nueva recepción
        </button>
      </footer>
    </section>
  );
}
