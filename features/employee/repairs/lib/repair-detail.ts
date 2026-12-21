import type { FolioQuotationMode } from "@/features/employee/repairs/lib/folio-quotation-presentation";
import type {
  EmployeeFolioRepair,
  QuotationState,
  RepairState,
} from "@/features/employee/repairs/lib/folio-summary";

export type RepairDetailExtraQuotation = Readonly<{
  amountCents: number;
  reason: string;
  state: QuotationState;
  quotedBy: string | null;
  quotedAt: string;
  respondedAt: string | null;
}>;

export type RepairDetailQuotation = Readonly<{
  id: string;
  priceCents: number;
  internal?: {
    policy?: string;
    partsCents: number;
    laborCents: number;
    extraCents: number;
    extraPartsCents: number | null;
    extraLaborCents: number | null;
  };
  state: QuotationState;
  quotedBy: string | null;
  quotedAt: string;
  respondedAt: string | null;
  extra: RepairDetailExtraQuotation | null;
}>;

export type RepairDetailEstimate = Readonly<{
  minimumCents: number;
  maximumCents: number;
  confidence: string;
  createdAt: string;
}>;

export type RepairDetailPhoto = Readonly<{
  id: string;
  order: number;
  url: string | null;
}>;

export type EmployeeRepairDetail = Readonly<{
  revisionToken?: string | null;
  balanceIfAcceptedCents?: number | null;
  folioId: string;
  folio: string;
  branchName: string;
  customerName: string;
  customerPhone: string;
  equipmentName: string;
  color: string | null;
  imeiLastFour: string | null;
  quotationMode: FolioQuotationMode;
  repair: Readonly<
    EmployeeFolioRepair & {
      origin: "recepcion" | "tecnico";
      diagnosis: string | null;
      createdAt: string;
    }
  >;
  quotation: RepairDetailQuotation | null;
  estimate: RepairDetailEstimate | null;
  photos: ReadonlyArray<RepairDetailPhoto>;
  photosWarning: string | null;
}>;

export type RepairDecisionTarget = "quotation" | "requote";

export type RepairClientDecision = "autorizada" | "rechazada";

export const REPAIR_DETAIL_STATUS_MESSAGES = {
  pendiente_cotizacion:
    "Esta reparación necesita una cotización técnica. Una estimación de IA, cuando exista, es orientativa y requiere validación del técnico.",
  esperando_cliente:
    "Hay una respuesta del cliente pendiente. Revisa si corresponde a la cotización inicial o a un adicional antes de registrarla.",
  autorizada:
    "El cliente autorizó esta reparación. Consulta la cotización y la información registrada.",
  en_reparacion:
    "Esta reparación está en proceso. Consulta el diagnóstico y las evidencias registradas por el técnico.",
  finalizada:
    "Esta reparación fue finalizada. La entrega del equipo se gestiona con el folio principal.",
  rechazada_por_cliente:
    "El cliente rechazó esta reparación. Su información se conserva para consulta y su importe queda excluido del total del equipo.",
  rechazada_por_tecnico:
    "El técnico rechazó esta reparación. Su información se conserva para consulta y su importe queda excluido del total del equipo.",
} satisfies Record<RepairState, string>;

// Determina los botones de la pantalla. El servidor deberá validar
// nuevamente la sesión, la sucursal y los datos actuales al guardar.
export function getRepairPendingDecision(
  data: EmployeeRepairDetail,
): RepairDecisionTarget | null {
  if (
    data.quotationMode !== "technician" ||
    data.repair.state !== "esperando_cliente" ||
    !data.quotation
  ) {
    return null;
  }

  if (data.quotation.state === "pendiente") {
    return "quotation";
  }

  if (
    data.quotation.state === "autorizada" &&
    data.quotation.extra?.state === "pendiente"
  ) {
    return "requote";
  }

  return null;
}
