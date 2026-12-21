import type { RepairState, QuotationState } from "@/features/employee/repairs/lib/folio-summary";

/** Datos expresamente permitidos en la etiqueta interna. Sin contacto ni pagos. */
export type FolioTicketData = Readonly<{
  folio: string;
  branchName: string;
  printedAt: string;
  receivedAt: string;
  receivedBy: string | null;
  customerName: string;
  equipment: Readonly<{
    brand: string;
    model: string;
    modelNumber: string | null;
    capacity: string | null;
    color: string | null;
    imei: string | null;
    serialNumber: string | null;
  }>;
  problemDescription: string;
  physicalCondition: Readonly<{
    damages: ReadonlyArray<string>;
    observations: string | null;
  }> | null;
  repairs: ReadonlyArray<{
    subfolio: string;
    categoryName: string;
    repairTypeName: string;
    problemDescription: string;
    state: RepairState;
    authorization: QuotationState | null;
    extraAuthorization: QuotationState | null;
  }>;
}>;

export type FolioTicketResult =
  | { status: "success"; data: FolioTicketData }
  | { status: "error"; message: string };

const ticketDateFormatter = new Intl.DateTimeFormat("es-MX", {
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
  timeZone: "America/Mexico_City",
});

export function formatTicketDate(value: string) {
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? "Sin fecha registrada"
    : ticketDateFormatter.format(date);
}

export function getTicketEquipmentName(equipment: FolioTicketData["equipment"]) {
  const brand = equipment.brand.trim();
  const model = equipment.model.trim();
  return model.toLocaleLowerCase("es-MX").startsWith(`${brand.toLocaleLowerCase("es-MX")} `)
    ? model
    : `${brand} ${model}`.trim();
}

export function getTicketAuthorizationLabel(state: QuotationState | null) {
  switch (state) {
    case "autorizada": return "Autorizada";
    case "rechazada": return "Rechazada";
    case "pendiente": return "Pendiente de respuesta";
    default: return "Pendiente de cotización técnica";
  }
}
