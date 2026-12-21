"use client";

import {
  createFolioTicketPdf,
  TICKET_PAPER_WIDTH_MM,
} from "@/features/printing/lib/folio-ticket-pdf";
import type { FolioTicketData } from "@/features/printing/lib/folio-ticket";

export type ReceptionPrintDocument = "qr" | "barcode" | "ticket";

export type ReceptionPrintData = {
  branchName: string;
  folio: string;
  ticket?: FolioTicketData;
  repairs: ReadonlyArray<{
    subfolio: string;
    repairTypeName: string;
  }>;
};

export type ReceptionCodeImage = {
  dataUrl: string;
  width: number;
  height: number;
};

export async function createReceptionCodeImage(
  kind: Exclude<ReceptionPrintDocument, "ticket">,
  folio: string,
  resolution: "preview" | "thermal" = "preview",
): Promise<ReceptionCodeImage> {
  if (!folio.trim()) {
    throw new Error("El folio del equipo no está disponible.");
  }

  const canvas = document.createElement("canvas");

  if (kind === "qr") {
    const QRCode = await import("qrcode");

    await QRCode.toCanvas(canvas, folio, {
      errorCorrectionLevel: "M",
      margin: 4,
      width: resolution === "thermal" ? 232 : 512,
      color: {
        dark: "#000000",
        light: "#ffffff",
      },
    });
  } else {
    const { default: JsBarcode } = await import("jsbarcode");

    const options = {
      format: "CODE128",
      width: resolution === "thermal" ? 2 : 3,
      height: resolution === "thermal" ? 80 : 120,
      margin: resolution === "thermal" ? 20 : 30,
      displayValue: false,
      background: "#ffffff",
      lineColor: "#000000",
    };
    JsBarcode(canvas, folio, options);
    // Folios largos: un punto por módulo antes que comprimir las barras.
    if (resolution === "thermal" && canvas.width > 384) {
      JsBarcode(canvas, folio, { ...options, width: 1, margin: 10 });
    }
  }

  return {
    dataUrl: canvas.toDataURL("image/png"),
    width: canvas.width,
    height: canvas.height,
  };
}

export async function createReceptionPdf(
  kind: ReceptionPrintDocument,
  data: ReceptionPrintData,
): Promise<Blob> {
  if (!data.folio.trim()) {
    throw new Error("El folio del equipo no está disponible.");
  }

  if (kind === "ticket") {
    if (!data.ticket || data.ticket.folio !== data.folio) {
      throw new Error("No está disponible la información completa del ticket. Inténtalo nuevamente.");
    }
    const [qr, barcode] = await Promise.all([
      createReceptionCodeImage("qr", data.folio, "thermal"),
      createReceptionCodeImage("barcode", data.folio, "thermal"),
    ]);
    return createFolioTicketPdf(data.ticket, { qr, barcode });
  }

  const { jsPDF } = await import("jspdf");
  const image = await createReceptionCodeImage(kind, data.folio, "thermal");
  const imageWidth = image.width / 8;
  const imageHeight = image.height / 8;
  if (imageWidth > 48) {
    throw new Error("El código del folio supera el ancho imprimible del ticket.");
  }

  const pdf = new jsPDF({
    orientation: "portrait",
    unit: "mm",
    format: [TICKET_PAPER_WIDTH_MM, Math.max(TICKET_PAPER_WIDTH_MM, imageHeight + 27)],
    compress: true,
    putOnlyUsedFonts: true,
  });

  const documentName = {
    qr: "QR",
    barcode: "Codigo de barras",
  }[kind];

  pdf.setProperties({
    title: data.folio + " - " + documentName,
  });

  const pageWidth = pdf.internal.pageSize.getWidth();
  const imageX = (pageWidth - imageWidth) / 2;
  const imageY = 16;

  pdf.setFont("helvetica", "bold");
  pdf.setFontSize(10);
  pdf.text("MARCEL FIX", pageWidth / 2, 8, { align: "center" });
  pdf.setFont("helvetica", "normal");
  pdf.setFontSize(7);
  pdf.text(documentName, pageWidth / 2, 12, { align: "center" });
  pdf.addImage(image.dataUrl, "PNG", imageX, imageY, imageWidth, imageHeight);

  pdf.setFont("courier", "bold");
  pdf.setFontSize(10);
  pdf.text(data.folio, pageWidth / 2, imageY + imageHeight + 5, {
    align: "center",
  });

  return pdf.output("blob");
}

export async function openReceptionPdf(
  kind: ReceptionPrintDocument,
  data: ReceptionPrintData | (() => Promise<ReceptionPrintData>),
): Promise<void> {
  // Se abre durante el clic, antes de cargar las librerías y generar el PDF.
  const pdfWindow = window.open("about:blank", "_blank");

  if (!pdfWindow) {
    throw new Error(
      "Permite las ventanas emergentes de este sitio para abrir el PDF.",
    );
  }

  let objectUrl: string | null = null;

  try {
    pdfWindow.opener = null;
    pdfWindow.document.title = "Generando PDF";
    pdfWindow.document.body.textContent = "Generando PDF...";

    const printData = typeof data === "function" ? await data() : data;
    if (pdfWindow.closed) return;
    const blob = await createReceptionPdf(kind, printData);

    if (pdfWindow.closed) {
      return;
    }

    const documentUrl = URL.createObjectURL(blob);
    objectUrl = documentUrl;
    pdfWindow.location.replace(documentUrl);

    // El PDF sigue disponible hasta que se cierre su pestaña.
    const cleanupInterval = window.setInterval(() => {
      if (pdfWindow.closed) {
        URL.revokeObjectURL(documentUrl);
        window.clearInterval(cleanupInterval);
      }
    }, 2000);
  } catch (error) {
    if (objectUrl) {
      URL.revokeObjectURL(objectUrl);
    }

    if (!pdfWindow.closed) {
      pdfWindow.close();
    }

    throw error;
  }
}
