import type { EmployeeRepairDetail } from "@/features/employee/repairs/lib/repair-detail";
import type { GlobalFolioState } from "@/features/employee/repairs/lib/repair-list";
import type { RepairState } from "@/features/employee/repairs/lib/folio-summary";

export const WORKSHOP_REPAIR_OPERATIONS = [
  "iniciar", "diagnostico", "cotizar", "recotizar", "finalizar", "rechazar", "agregar_foto", "eliminar_foto",
] as const;

export type WorkshopRepairOperation = (typeof WORKSHOP_REPAIR_OPERATIONS)[number];
export type WorkshopRepairField = "technicianNip" | "diagnosis" | "parts" | "labor" | "extraAmount" | "reason" | "photo";

export type WorkshopRepairDetail = EmployeeRepairDetail & {
  deletablePhotoIds: ReadonlyArray<string>;
  technician: { name: string; action: string; recordedAt: string; detail: string } | null;
};

export type WorkshopRepairActionState = {
  status: "idle" | "error" | "success";
  message: string;
  fieldErrors: Partial<Record<WorkshopRepairField, string>>;
  refreshRequired: boolean;
  sessionExpired: boolean;
  confirmation: {
    folioId: string;
    repairId: string;
    operation: WorkshopRepairOperation;
    repairState: RepairState;
    globalState: GlobalFolioState;
    updatedAt: string;
    technicianName: string | null;
  } | null;
};

export const initialWorkshopRepairActionState: WorkshopRepairActionState = {
  status: "idle", message: "", fieldErrors: {}, refreshRequired: false, sessionExpired: false, confirmation: null,
};

export const WORKSHOP_REPAIR_STATUS_MESSAGES = {
  pendiente_cotizacion: "Está pendiente la cotización técnica de esta reparación.",
  esperando_cliente: "La reparación está en pausa mientras se registra la respuesta del cliente.",
  autorizada: "El cliente autorizó la reparación. Acepta la autorización para comenzar o retomar el trabajo.",
  en_reparacion: "Puedes actualizar el diagnóstico, administrar las evidencias y completar el trabajo de este subfolio.",
  finalizada: "El trabajo de este subfolio está terminado. El equipo finalizará cuando todos sus subfolios estén cerrados.",
  rechazada_por_cliente: "El cliente rechazó la propuesta. Este subfolio queda cerrado y excluido del total del equipo.",
  rechazada_por_tecnico: "La reparación fue rechazada por el técnico. Este subfolio queda cerrado y excluido del total del equipo.",
} satisfies Record<RepairState, string>;

export function isWorkshopRepairOperation(value: unknown): value is WorkshopRepairOperation {
  return typeof value === "string" && WORKSHOP_REPAIR_OPERATIONS.some((operation) => operation === value);
}

export function requiresWorkshopTechnicianNip(operation: WorkshopRepairOperation) {
  return ["cotizar", "recotizar", "finalizar", "rechazar"].includes(operation);
}

// Los importes se convierten sin redondear decimales introducidos por el usuario.
export function parseWorkshopCurrencyCents(value: unknown): number | null {
  if (typeof value !== "string") return null;
  const text = value.trim();
  if (!/^\d{1,10}(?:\.\d{1,2})?$/.test(text)) return null;
  const [whole, decimals = ""] = text.split(".");
  const cents = Number(whole) * 100 + Number(decimals.padEnd(2, "0"));
  return Number.isSafeInteger(cents) && cents <= 999_999_999_999 ? cents : null;
}

export function uncertainWorkshopRepairState(): WorkshopRepairActionState {
  return {
    ...initialWorkshopRepairActionState,
    status: "error",
    message: "No fue posible confirmar el resultado. Actualiza la reparación y revisa su estado antes de intentarlo nuevamente.",
    refreshRequired: true,
  };
}
