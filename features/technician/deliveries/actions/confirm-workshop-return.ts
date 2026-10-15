"use server";

import { revalidatePath } from "next/cache";

import { WORKSHOP_TRANSFER_DESTINATION } from "@/features/employee/transfers/lib/transfer-confirmation";
import { getWorkshopSession } from "@/features/technician/auth/queries/get-workshop-session";
import {
  MAX_WORKSHOP_RETURN_BATCH_SIZE,
  WORKSHOP_RETURN_DIRECTION,
  initialConfirmWorkshopReturnState,
  uncertainWorkshopReturnState,
  type ConfirmedWorkshopReturn,
  type ConfirmedWorkshopReturnItem,
  type ConfirmWorkshopReturnState,
} from "@/features/technician/deliveries/lib/workshop-deliveries";
import { hashAccessCode, isValidAccessCode } from "@/lib/security/access-code";
import { createAdminClient } from "@/lib/supabase/admin";

const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const timestampPattern = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,6})?(?:Z|[+-]\d{2}:\d{2})$/;

function errorState(message: string, options: { technicianNip?: string; refreshRequired?: boolean; sessionExpired?: boolean } = {}): ConfirmWorkshopReturnState {
  return {
    ...initialConfirmWorkshopReturnState,
    status: "error", message,
    fieldErrors: options.technicianNip ? { technicianNip: options.technicianNip } : {},
    refreshRequired: options.refreshRequired ?? false,
    sessionExpired: options.sessionExpired ?? false,
  };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function uuid(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const normalized = value.trim().toLowerCase();
  return uuidPattern.test(normalized) ? normalized : null;
}

function parseFolioIds(formData: FormData): string[] | null {
  const raw = formData.get("folioIds");
  if (typeof raw !== "string" || raw.length > 5_000) return null;
  let value: unknown;
  try { value = JSON.parse(raw); } catch { return null; }
  if (!Array.isArray(value) || value.length === 0 || value.length > MAX_WORKSHOP_RETURN_BATCH_SIZE) return null;
  const ids: string[] = [];
  for (const item of value) {
    const id = uuid(item);
    if (!id) return null;
    ids.push(id);
  }
  return new Set(ids).size === ids.length ? ids : null;
}

function parseConfirmation(value: unknown, requestedIds: readonly string[]): ConfirmedWorkshopReturn | null {
  if (!isRecord(value)) return null;
  const technicianId = uuid(value.technicianId);
  if (!technicianId || typeof value.technicianName !== "string" || !value.technicianName.trim() ||
    value.origin !== WORKSHOP_TRANSFER_DESTINATION || value.direction !== WORKSHOP_RETURN_DIRECTION ||
    typeof value.sentAt !== "string" || !timestampPattern.test(value.sentAt) || !Number.isFinite(Date.parse(value.sentAt)) ||
    value.count !== requestedIds.length || !Array.isArray(value.items) || value.items.length !== requestedIds.length) return null;

  const pending = new Set(requestedIds);
  const transfers = new Set<string>();
  const branches = new Map<string, string>();
  const items: ConfirmedWorkshopReturnItem[] = [];
  for (const item of value.items) {
    if (!isRecord(item)) return null;
    const folioId = uuid(item.folioId), transferId = uuid(item.transferId), branchId = uuid(item.branchId);
    if (!folioId || !transferId || !branchId || !pending.delete(folioId) || transfers.has(transferId) ||
      typeof item.folio !== "string" || !item.folio.trim() || typeof item.brand !== "string" || typeof item.model !== "string" ||
      typeof item.branchName !== "string" || !item.branchName.trim() ||
      (branches.has(branchId) && branches.get(branchId) !== item.branchName)) return null;
    transfers.add(transferId);
    branches.set(branchId, item.branchName);
    items.push({ folioId, transferId, branchId, branchName: item.branchName, folio: item.folio, brand: item.brand, model: item.model });
  }
  if (pending.size !== 0) return null;
  return {
    technicianId, technicianName: value.technicianName, origin: WORKSHOP_TRANSFER_DESTINATION,
    direction: WORKSHOP_RETURN_DIRECTION, sentAt: value.sentAt, count: items.length, items,
  };
}

function rpcFailure(error: { code: string; message: string; details: string }, requestedIds: readonly string[]): ConfirmWorkshopReturnState {
  let folio: string | null = null;
  try {
    const detail: unknown = JSON.parse(error.details);
    if (isRecord(detail) && requestedIds.includes(uuid(detail.folioId) ?? "") && typeof detail.folio === "string") folio = detail.folio.trim() || null;
  } catch { /* El mensaje general sigue siendo suficiente. */ }
  const subject = folio ? `El folio ${folio}` : "Uno de los folios seleccionados";
  const refresh = { refreshRequired: true };
  switch (error.message) {
    case "MF_TECHNICIAN_INVALID": {
      const message = "El NIP no corresponde a un técnico activo.";
      return errorState(message, { technicianNip: message });
    }
    case "MF_INVALID_REQUEST": return errorState("La selección no es válida. Actualiza la lista.", refresh);
    case "MF_RECORD_NOT_FOUND": return errorState("Uno de los equipos ya no está disponible. Actualiza la lista.", refresh);
    case "MF_RETURN_NOT_ELIGIBLE": return errorState(`${subject} ya no está listo para enviar. No se registró ninguna salida de este lote. Actualiza y revisa los equipos.`, refresh);
    case "MF_RETURN_NOT_READY": return errorState("No fue posible validar las fechas del traslado. Actualiza la lista.", refresh);
    case "MF_TRANSACTION_FAILED": return errorState("No fue posible completar el lote. No se registró ninguna salida. Actualiza la lista.", refresh);
  }
  if (["55P03", "40P01", "40001", "57014", "23505"].includes(error.code)) return errorState("El lote cambió o está siendo actualizado. Actualiza la lista antes de continuar.", refresh);
  if (["PGRST202", "42501"].includes(error.code)) return errorState("El envío a sucursal no está disponible. Contacta al administrador.");
  return uncertainWorkshopReturnState();
}

export async function confirmWorkshopReturn(previousState: ConfirmWorkshopReturnState, formData: FormData): Promise<ConfirmWorkshopReturnState> {
  void previousState;
  try {
    if (!(await getWorkshopSession())) return errorState("La sesión del taller terminó. Vuelve a iniciar sesión.", { refreshRequired: true, sessionExpired: true });
  } catch { return errorState("No fue posible validar la sesión del taller. Inténtalo nuevamente."); }
  if (!(formData instanceof FormData)) return errorState("No fue posible leer la selección de equipos.");
  const folioIds = parseFolioIds(formData);
  if (!folioIds) return errorState(`Selecciona entre 1 y ${MAX_WORKSHOP_RETURN_BATCH_SIZE} folios distintos para enviar.`);
  const rawNip = formData.get("technicianNip");
  const nip = typeof rawNip === "string" ? rawNip.trim() : "";
  if (!isValidAccessCode(nip)) {
    const message = "Ingresa el NIP del técnico responsable de cuatro dígitos.";
    return errorState(message, { technicianNip: message });
  }

  let supabase: ReturnType<typeof createAdminClient>;
  let nipHash: string;
  try { supabase = createAdminClient(); nipHash = hashAccessCode(nip, "technician"); }
  catch { return errorState("No fue posible preparar la salida. Inténtalo más tarde."); }

  let confirmation: ConfirmedWorkshopReturn;
  try {
    const { data, error } = await supabase.rpc("confirmar_regreso_sucursal_v1", {
      p_folio_ids: folioIds, p_nip_hash: nipHash,
    }).abortSignal(AbortSignal.timeout(12_000));
    if (error) return rpcFailure(error, folioIds);
    const parsed = parseConfirmation(data, folioIds);
    if (!parsed) return uncertainWorkshopReturnState();
    confirmation = parsed;
  } catch { return uncertainWorkshopReturnState(); }

  let refreshRequired = false;
  for (const path of ["/tecnico/(protected)", "/empleado/(protected)"]) {
    try { revalidatePath(path, "layout"); } catch { refreshRequired = true; }
  }
  for (const path of ["/admin/equipos", "/admin/auditorias"]) {
    try { revalidatePath(path); } catch { refreshRequired = true; }
  }
  return {
    status: "success",
    message: `Se confirmó la salida de ${confirmation.count} ${confirmation.count === 1 ? "equipo" : "equipos"} hacia ${confirmation.count === 1 ? "su sucursal de origen" : "sus sucursales de origen"}.`,
    fieldErrors: {}, refreshRequired, sessionExpired: false, confirmation,
  };
}
