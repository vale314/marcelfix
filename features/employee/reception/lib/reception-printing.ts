"use client";

import type { jsPDF } from "jspdf";

export type ReceptionPrintDocument = "qr" | "barcode" | "ticket";

export type ReceptionPrintData = {
  branchName: string;
  folio: string;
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
      width: 512,
      color: {
        dark: "#000000",
        light: "#ffffff",
      },
    });
  } else {
    const { default: JsBarcode } = await import("jsbarcode");

    JsBarcode(canvas, folio, {
      format: "CODE128",
      width: 3,
      height: 120,
      margin: 30,
      displayValue: false,
      background: "#ffffff",
      lineColor: "#000000",
    });
  }

  return {
    dataUrl: canvas.toDataURL("image/png"),
    width: canvas.width,
    height: canvas.height,
  };
}

function writeTicketJson(pdf: jsPDF, data: ReceptionPrintData) {
  const ticket = {
    folio: data.folio,
    sucursal: data.branchName,
    reparaciones: data.repairs.map((repair) => ({
      subfolio: repair.subfolio,
      reparacion: repair.repairTypeName,
    })),
  };

  // Los escapes Unicode conservan los datos usando la fuente estándar del PDF.
  const json = JSON.stringify(ticket, null, 2).replace(
    /[\u0080-\uffff]/g,
    (character) =>
      "\\u" + character.charCodeAt(0).toString(16).padStart(4, "0"),
  );

  const margin = 16;
  const lineHeight = 4.5;
  const pageWidth = pdf.internal.pageSize.getWidth();
  const pageHeight = pdf.internal.pageSize.getHeight();

  pdf.setFont("courier", "normal");
  pdf.setFontSize(10);

  const lines = pdf.splitTextToSize(json, pageWidth - margin * 2) as string[];

  let positionY = margin + lineHeight;

  for (const line of lines) {
    if (positionY > pageHeight - margin) {
      pdf.addPage();
      positionY = margin + lineHeight;
    }

    pdf.text(line, margin, positionY);
    positionY += lineHeight;
  }
}

export async function createReceptionPdf(
  kind: ReceptionPrintDocument,
  data: ReceptionPrintData,
): Promise<Blob> {
  if (!data.folio.trim()) {
    throw new Error("El folio del equipo no está disponible.");
  }

  const { jsPDF } = await import("jspdf");

  const pdf = new jsPDF({
    orientation: "portrait",
    unit: "mm",
    format: "a4",
    compress: true,
    putOnlyUsedFonts: true,
  });

  const documentName = {
    qr: "QR",
    barcode: "Codigo de barras",
    ticket: "Ticket provisional",
  }[kind];

  pdf.setProperties({
    title: data.folio + " - " + documentName,
  });

  if (kind === "ticket") {
    writeTicketJson(pdf, data);
  } else {
    const image = await createReceptionCodeImage(kind, data.folio);
    const pageWidth = pdf.internal.pageSize.getWidth();
    const imageWidth = kind === "qr" ? 50 : 100;
    const imageHeight = (image.height * imageWidth) / image.width;
    const imageX = (pageWidth - imageWidth) / 2;
    const imageY = 20;

    pdf.addImage(image.dataUrl, "PNG", imageX, imageY, imageWidth, imageHeight);

    pdf.setFont("courier", "bold");
    pdf.setFontSize(14);
    pdf.text(data.folio, pageWidth / 2, imageY + imageHeight + 8, {
      align: "center",
    });
  }

  return pdf.output("blob");
}

export async function openReceptionPdf(
  kind: ReceptionPrintDocument,
  data: ReceptionPrintData,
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

    const blob = await createReceptionPdf(kind, data);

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
