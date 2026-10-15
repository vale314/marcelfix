"use client";

import { createReceptionCodeImage } from "@/features/employee/reception/lib/reception-printing";
import type { ConfirmedWorkshopTransfer } from "@/features/employee/transfers/lib/transfer-confirmation";
import {
  formatTransferDate,
  getTransferEquipmentName,
} from "@/features/employee/transfers/lib/transfer-presentation";

export type TransferManifestDocument = Readonly<{
  title: string;
  originName: string;
  destinationName: string;
  responsibleName: string;
  sentAt: string;
  items: ConfirmedWorkshopTransfer["items"];
}>;

function employeeManifestDocument(confirmation: ConfirmedWorkshopTransfer): TransferManifestDocument {
  return {
    title: "Manifiesto de envío al taller",
    originName: confirmation.branchName,
    destinationName: confirmation.destination,
    responsibleName: confirmation.employeeName,
    sentAt: confirmation.sentAt,
    items: confirmation.items,
  };
}

export async function createTransferManifestPdf(confirmation: ConfirmedWorkshopTransfer): Promise<Blob> {
  return createTransferManifestDocumentPdf(employeeManifestDocument(confirmation));
}

export async function openTransferManifestPdf(confirmation: ConfirmedWorkshopTransfer): Promise<void> {
  return openTransferManifestDocumentPdf(employeeManifestDocument(confirmation));
}

export async function createTransferManifestDocumentPdf(
  document: TransferManifestDocument,
): Promise<Blob> {
  const { jsPDF } = await import("jspdf");
  const pdf = new jsPDF({
    orientation: "portrait",
    unit: "mm",
    format: "a4",
    compress: true,
    putOnlyUsedFonts: true,
  });

  pdf.setProperties({ title: `MarcelFix - ${document.title}` });

  const margin = 16;
  const width = pdf.internal.pageSize.getWidth();
  const height = pdf.internal.pageSize.getHeight();
  const bottom = height - 22;
  const contentWidth = width - margin * 2;
  let y = 0;

  function header() {
    pdf.setFont("helvetica", "bold");
    pdf.setFontSize(16);
    pdf.setTextColor(37, 99, 235);
    pdf.text("MarcelFix", margin, 20);
    pdf.setFontSize(11);
    pdf.setTextColor(30, 41, 59);
    pdf.text(document.title, margin, 28);
    pdf.setDrawColor(226, 232, 240);
    pdf.line(margin, 33, width - margin, 33);
    y = 42;
  }

  function ensureSpace(space: number) {
    if (y + space <= bottom) return;
    pdf.addPage();
    header();
  }

  function writeText(text: string, bold = false, size = 10) {
    pdf.setFont("helvetica", bold ? "bold" : "normal");
    pdf.setFontSize(size);
    const lines = pdf.splitTextToSize(text, contentWidth) as string[];

    for (const line of lines) {
      ensureSpace(5);
      // El encabezado de una página nueva cambia la fuente.
      pdf.setFont("helvetica", bold ? "bold" : "normal");
      pdf.setFontSize(size);
      pdf.setTextColor(30, 41, 59);
      pdf.text(line, margin, y);
      y += 5;
    }
  }

  function textHeight(text: string, bold = false, size = 10) {
    pdf.setFont("helvetica", bold ? "bold" : "normal");
    pdf.setFontSize(size);
    const lines = pdf.splitTextToSize(text, contentWidth) as string[];
    return lines.length * 5;
  }

  header();
  writeText(`Origen: ${document.originName}`);
  writeText(`Destino: ${document.destinationName}`);
  writeText(`Responsable: ${document.responsibleName}`);
  writeText(`Fecha de envío: ${formatTransferDate(document.sentAt)}`);
  writeText(`Equipos enviados: ${document.items.length}`, true);
  y += 6;

  for (const [index, item] of document.items.entries()) {
    const [qr, barcode] = await Promise.all([
      createReceptionCodeImage("qr", item.folio),
      createReceptionCodeImage("barcode", item.folio),
    ]);

    const qrWidth = 32;
    const qrHeight = (qr.height * qrWidth) / qr.width;
    const barcodeSlotWidth = 100;
    const barcodeScale = Math.min(
      barcodeSlotWidth / barcode.width,
      40 / barcode.height,
    );
    const barcodeWidth = barcode.width * barcodeScale;
    const barcodeHeight = barcode.height * barcodeScale;
    const imageHeight = Math.max(qrHeight, barcodeHeight);
    const codesHeight = imageHeight + 18;

    const title = `${index + 1}. ${item.folio}`;
    const equipment = getTransferEquipmentName(item.brand, item.model);
    const transfer = `Traslado: ${item.transferId}`;
    const rowHeight =
      textHeight(title, true, 11) +
      textHeight(equipment) +
      textHeight(transfer, false, 8) +
      codesHeight;

    // Mantiene el folio, sus datos y ambos códigos juntos cuando caben.
    ensureSpace(rowHeight <= bottom - 42 ? rowHeight : 15);
    writeText(title, true, 11);
    writeText(equipment);
    writeText(transfer, false, 8);

    if (y + codesHeight > bottom) {
      ensureSpace(codesHeight + 10);
      writeText(title, true, 11);
      writeText(transfer, false, 8);
    }

    const barcodeCenter = width - margin - barcodeSlotWidth / 2;
    const qrSlotWidth = contentWidth - barcodeSlotWidth - 12;
    const qrCenter = margin + qrSlotWidth / 2;
    const imageY = y + 6;

    pdf.setFont("helvetica", "normal");
    pdf.setFontSize(9);
    pdf.setTextColor(100, 116, 139);
    pdf.text("QR", qrCenter, y + 3, { align: "center" });
    pdf.text("Código de barras", barcodeCenter, y + 3, { align: "center" });

    pdf.addImage(
      qr.dataUrl,
      "PNG",
      qrCenter - qrWidth / 2,
      imageY,
      qrWidth,
      qrHeight,
      `qr-${item.folioId}`,
    );
    pdf.addImage(
      barcode.dataUrl,
      "PNG",
      barcodeCenter - barcodeWidth / 2,
      imageY + (imageHeight - barcodeHeight) / 2,
      barcodeWidth,
      barcodeHeight,
      `barcode-${item.folioId}`,
    );

    const folioY = imageY + imageHeight + 4;
    pdf.setFont("courier", "bold");
    pdf.setFontSize(9);
    pdf.setTextColor(30, 41, 59);
    pdf.text(item.folio, qrCenter, folioY, { align: "center" });
    pdf.text(item.folio, barcodeCenter, folioY, { align: "center" });

    y = folioY + 4;
    pdf.setDrawColor(226, 232, 240);
    pdf.line(margin, y, width - margin, y);
    y += 4;
  }

  ensureSpace(28);
  y += 8;
  writeText("Firma de entrega: __________________________________");
  y += 5;
  writeText("Firma de recepción: _________________________________");

  const pages = pdf.getNumberOfPages();
  for (let page = 1; page <= pages; page++) {
    pdf.setPage(page);
    pdf.setFont("helvetica", "normal");
    pdf.setFontSize(8);
    pdf.setTextColor(100, 116, 139);
    pdf.text(`Página ${page} de ${pages}`, width - margin, height - 12, {
      align: "right",
    });
  }

  return pdf.output("blob");
}

export async function openTransferManifestDocumentPdf(
  document: TransferManifestDocument,
): Promise<void> {
  const pdfWindow = window.open("about:blank", "_blank");

  if (!pdfWindow) {
    throw new Error("Permite las ventanas emergentes de este sitio para abrir el manifiesto.");
  }

  let objectUrl: string | null = null;

  try {
    pdfWindow.opener = null;
    pdfWindow.document.title = "Generando manifiesto";
    pdfWindow.document.body.textContent = "Generando manifiesto...";

    const blob = await createTransferManifestDocumentPdf(document);
    if (pdfWindow.closed) return;

    const documentUrl = URL.createObjectURL(blob);
    objectUrl = documentUrl;
    pdfWindow.location.replace(documentUrl);

    const interval = window.setInterval(() => {
      if (!pdfWindow.closed) return;
      URL.revokeObjectURL(documentUrl);
      window.clearInterval(interval);
    }, 2_000);
  } catch {
    if (objectUrl) URL.revokeObjectURL(objectUrl);
    if (!pdfWindow.closed) pdfWindow.close();
    throw new Error("No fue posible generar el manifiesto. Inténtalo nuevamente.");
  }
}
