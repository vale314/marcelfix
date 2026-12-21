import type { jsPDF } from "jspdf";
import { REPAIR_STATES } from "@/features/employee/repairs/lib/folio-summary";
import {
  formatTicketDate,
  getTicketAuthorizationLabel,
  getTicketEquipmentName,
  type FolioTicketData,
} from "@/features/printing/lib/folio-ticket";

/** QOP-T58UB-RP: rollo 58 mm, área de impresión 48 mm, 8 puntos/mm. */
export const TICKET_PAPER_WIDTH_MM = 58;
export const TICKET_CONTENT_WIDTH_MM = 48;
const margin = (TICKET_PAPER_WIDTH_MM - TICKET_CONTENT_WIDTH_MM) / 2;
const top = 30;
const bottomMargin = 5;
// Evita el límite de tamaño de jsPDF y conserva íntegros los casos extensos.
const maximumHeight = 500;
const lineHeight = 3.8;

type CodeImage = { dataUrl: string; width: number; height: number };
type Command =
  | { kind: "text"; text: string; y: number; size: number; bold: boolean; centered: boolean }
  | { kind: "rule"; y: number }
  | { kind: "image"; image: CodeImage; y: number; width: number; height: number };
type TicketPage = { commands: Command[]; height: number };

function normalizeText(value: string) {
  return value.normalize("NFC").replace(/\r\n?/g, "\n")
    .replace(/[\t\u00a0]/g, " ").replace(/[\u0000-\u0008\u000b-\u001f\u007f]/g, "")
    .replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/[–—]/g, "-").trim();
}

function layoutTicket(pdf: jsPDF, data: FolioTicketData, codes: { qr: CodeImage; barcode: CodeImage }) {
  const pages: TicketPage[] = [];
  let page: TicketPage = { commands: [], height: 0 };
  let y = top;

  function newPage() {
    page.height = Math.ceil(y + bottomMargin);
    pages.push(page);
    page = { commands: [], height: 0 };
    y = top;
  }

  function ensureSpace(height: number) {
    if (y + height + bottomMargin > maximumHeight) newPage();
  }

  function lines(text: string, size = 8.5, bold = false, centered = false) {
    pdf.setFont("helvetica", bold ? "bold" : "normal");
    pdf.setFontSize(size);
    const wrapped = pdf.splitTextToSize(normalizeText(text), TICKET_CONTENT_WIDTH_MM) as string[];
    for (const line of wrapped) {
      ensureSpace(lineHeight);
      page.commands.push({ kind: "text", text: line, y, size, bold, centered });
      y += lineHeight;
    }
  }

  function section(label: string) {
    ensureSpace(lineHeight * 3 + 4);
    y += 1;
    page.commands.push({ kind: "rule", y: y - 1 });
    y += 3;
    lines(label, 8, true);
    y += 0.5;
  }

  function optional(label: string, value: string | null) {
    if (value?.trim()) lines(`${label}: ${value}`);
  }

  section("EQUIPO");
  lines(getTicketEquipmentName(data.equipment), 10, true);
  optional("Modelo núm.", data.equipment.modelNumber);
  optional("Capacidad", data.equipment.capacity);
  optional("Color", data.equipment.color);
  optional("IMEI", data.equipment.imei);
  optional("Serie", data.equipment.serialNumber);

  section("RECEPCIÓN EN SUCURSAL");
  lines(data.branchName, 9, true);
  lines(`Ingreso: ${formatTicketDate(data.receivedAt)}`);
  optional("Recibió", data.receivedBy);
  lines(`Cliente: ${data.customerName}`);

  section("PROBLEMA GENERAL");
  lines(data.problemDescription || "Sin descripción registrada.");

  section(`REPARACIONES (${data.repairs.length})`);
  lines("Estado y autorización al imprimir", 7);
  if (!data.repairs.length) lines("Sin reparaciones registradas.");
  for (const [index, repair] of data.repairs.entries()) {
    ensureSpace(lineHeight * 4);
    y += 1.5;
    lines(`${index + 1}. ${repair.subfolio}`, 9, true);
    lines(repair.categoryName, 8);
    lines(repair.repairTypeName, 9, true);
    if (repair.problemDescription.trim()) lines(repair.problemDescription);
    lines(`Estado: ${REPAIR_STATES[repair.state]?.label ?? "No disponible"}`, 8);
    lines(`Autorización: ${getTicketAuthorizationLabel(repair.authorization)}`, 8);
    if (repair.extraAuthorization) {
      lines(`Adicional: ${getTicketAuthorizationLabel(repair.extraAuthorization)}`, 8);
    }
  }

  if (data.physicalCondition) {
    section("ESTADO FÍSICO AL INGRESAR");
    lines(data.physicalCondition.damages.length
      ? data.physicalCondition.damages.join(", ")
      : "Sin daños visibles reportados.");
    if (data.physicalCondition.observations?.trim()) lines(data.physicalCondition.observations);
  }

  // Las imágenes se dibujan a 8 puntos/mm, sin estrechar las barras.
  const qrWidth = codes.qr.width / 8;
  const qrHeight = codes.qr.height / 8;
  const barcodeWidth = codes.barcode.width / 8;
  const barcodeHeight = codes.barcode.height / 8;
  if (Math.max(qrWidth, barcodeWidth) > TICKET_CONTENT_WIDTH_MM) {
    throw new Error("El código del folio supera el ancho imprimible del ticket.");
  }
  ensureSpace(qrHeight + barcodeHeight + 21);
  section("IDENTIFICACIÓN DEL EQUIPO");
  page.commands.push({ kind: "image", image: codes.qr, y, width: qrWidth, height: qrHeight });
  y += qrHeight + 1;
  page.commands.push({ kind: "image", image: codes.barcode, y, width: barcodeWidth, height: barcodeHeight });
  y += barcodeHeight + 4;
  lines(data.folio, 10, true, true);
  y += 1;
  page.height = Math.ceil(y + bottomMargin);
  pages.push(page);
  return pages;
}

export async function createFolioTicketPdf(
  data: FolioTicketData,
  codes: { qr: CodeImage; barcode: CodeImage },
): Promise<Blob> {
  const { jsPDF } = await import("jspdf");
  const pdf = new jsPDF({
    orientation: "portrait", unit: "mm", format: [TICKET_PAPER_WIDTH_MM, maximumHeight],
    compress: true, putOnlyUsedFonts: true,
  });
  const pages = layoutTicket(pdf, data, codes);
  pdf.deletePage(1);
  pdf.setProperties({ title: `${data.folio} - Ticket interno de equipo`, author: "MarcelFix" });

  for (const [index, page] of pages.entries()) {
    pdf.addPage([TICKET_PAPER_WIDTH_MM, page.height], "portrait");
    pdf.setTextColor(0);
    pdf.setDrawColor(0);
    pdf.setLineWidth(0.2);
    pdf.setFont("helvetica", "bold");
    pdf.setFontSize(13);
    pdf.text("MARCEL FIX", TICKET_PAPER_WIDTH_MM / 2, 9, { align: "center" });
    pdf.setFont("helvetica", "normal");
    pdf.setFontSize(7.5);
    pdf.text("Ticket interno de equipo", TICKET_PAPER_WIDTH_MM / 2, 13, { align: "center" });
    pdf.setFontSize(7);
    pdf.text(`Impresión: ${formatTicketDate(data.printedAt)}`, TICKET_PAPER_WIDTH_MM / 2, 17, { align: "center" });
    pdf.setFont("courier", "bold");
    pdf.setFontSize(14);
    pdf.text(data.folio, TICKET_PAPER_WIDTH_MM / 2, 24, { align: "center" });
    if (pages.length > 1) {
      pdf.setFont("helvetica", "normal");
      pdf.setFontSize(6.5);
      pdf.text(`Página ${index + 1} de ${pages.length}`, TICKET_PAPER_WIDTH_MM / 2, 28, { align: "center" });
    }

    for (const command of page.commands) {
      if (command.kind === "rule") {
        pdf.line(margin, command.y, TICKET_PAPER_WIDTH_MM - margin, command.y);
      } else if (command.kind === "image") {
        pdf.addImage(command.image.dataUrl, "PNG", (TICKET_PAPER_WIDTH_MM - command.width) / 2,
          command.y, command.width, command.height);
      } else {
        pdf.setFont("helvetica", command.bold ? "bold" : "normal");
        pdf.setFontSize(command.size);
        pdf.text(command.text, command.centered ? TICKET_PAPER_WIDTH_MM / 2 : margin,
          command.y, command.centered ? { align: "center" } : undefined);
      }
    }
  }
  return pdf.output("blob");
}
