"use server";

import { revalidatePath } from "next/cache";

import { getWorkshopSession } from "@/features/technician/auth/queries/get-workshop-session";
import {
  initialReceiveWorkshopEquipmentState,
  uncertainWorkshopReceiptState,
  type ConfirmedWorkshopReceipt,
  type ReceiveWorkshopEquipmentState,
} from "@/features/technician/receiving/lib/workshop-receiving";
import { hashAccessCode, isValidAccessCode } from "@/lib/security/access-code";
import { createAdminClient } from "@/lib/supabase/admin";

const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const timestampPattern = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,6})?(?:Z|[+-]\d{2}:\d{2})$/;

function normalizeUuid(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const id = value.trim().toLowerCase();
  return uuidPattern.test(id) ? id : null;
}

function errorState(
  message: string,
  options: { refreshRequired?: boolean; sessionExpired?: boolean; technicianNip?: string } = {},
): ReceiveWorkshopEquipmentState {
  return {
    ...initialReceiveWorkshopEquipmentState,
    status: "error",
    message,
    fieldErrors: options.technicianNip ? { technicianNip: options.technicianNip } : {},
    refreshRequired: options.refreshRequired ?? false,
    sessionExpired: options.sessionExpired ?? false,
  };
}

function parseConfirmation(
  value: unknown,
  folioId: string,
  transferId: string,
): ConfirmedWorkshopReceipt | null {
  if (typeof value !== "object" || value === null || Array.isArray(value)) return null;
  const data = value as Record<string, unknown>;
  const branchId = normalizeUuid(data.branchId);
  const technicianId = normalizeUuid(data.technicianId);
  if (
    normalizeUuid(data.folioId) !== folioId ||
    normalizeUuid(data.transferId) !== transferId ||
    !branchId || !technicianId ||
    typeof data.folio !== "string" || !data.folio.trim() ||
    typeof data.brand !== "string" || !data.brand.trim() ||
    typeof data.model !== "string" || !data.model.trim() ||
    typeof data.branchName !== "string" || !data.branchName.trim() ||
    typeof data.technicianName !== "string" || !data.technicianName.trim() ||
    data.direction !== "sucursal_a_taller" || data.globalState !== "en_reparacion" ||
    typeof data.sentAt !== "string" || typeof data.receivedAt !== "string" ||
    !timestampPattern.test(data.sentAt) || !timestampPattern.test(data.receivedAt) ||
    !Number.isFinite(Date.parse(data.sentAt)) || !Number.isFinite(Date.parse(data.receivedAt)) ||
    Date.parse(data.receivedAt) < Date.parse(data.sentAt)
  ) return null;
  return {
    transferId, folioId, branchId, technicianId,
    folio: data.folio,
    brand: data.brand,
    model: data.model,
    branchName: data.branchName,
    technicianName: data.technicianName,
    direction: "sucursal_a_taller",
    sentAt: data.sentAt,
    receivedAt: data.receivedAt,
    globalState: "en_reparacion",
  };
}

function rpcErrorState(error: { code: string; message: string }): ReceiveWorkshopEquipmentState {
  const refresh = { refreshRequired: true };
  switch (error.message) {
    case "MF_TECHNICIAN_INVALID": {
      const message = "El NIP no corresponde a un técnico activo.";
      return errorState(message, { technicianNip: message });
    }
    case "MF_INVALID_REQUEST":
    case "MF_FOLIO_NOT_FOUND":
    case "MF_TRANSFER_NOT_FOUND":
    case "MF_TRANSFER_INVALID":
      return errorState("El envío ya no está disponible para esta recepción. Actualiza la lista.", refresh);
    case "MF_TRANSFER_ALREADY_RECEIVED":
      return errorState("Este equipo ya fue recibido en taller. Actualiza la lista y consúltalo en Equipos.", refresh);
    case "MF_STATE_CHANGED":
      return errorState("El estado del equipo cambió. Actualiza la lista antes de confirmar su recepción.", refresh);
    case "MF_TRANSFER_NOT_READY":
      return errorState("La fecha del envío no permite registrar la recepción. Actualiza la lista o contacta al administrador.", refresh);
    case "MF_TRANSACTION_FAILED":
      return errorState("No se pudo completar la recepción. Actualiza la lista antes de intentarlo nuevamente.", refresh);
  }
  if (["55P03", "40P01", "57014", "40001"].includes(error.code)) {
    return errorState("El equipo está siendo actualizado. Actualiza la lista y vuelve a revisar el envío.", refresh);
  }
  if (["PGRST202", "42501"].includes(error.code)) {
    return errorState("La recepción en taller no está disponible en este momento. Contacta al administrador.");
  }
  return uncertainWorkshopReceiptState();
}

export async function receiveWorkshopEquipment(
  previousState: ReceiveWorkshopEquipmentState,
  formData: FormData,
): Promise<ReceiveWorkshopEquipmentState> {
  void previousState;
  try {
    if (!(await getWorkshopSession())) {
      return errorState("Tu sesión del taller terminó. Vuelve a iniciar sesión.", {
        refreshRequired: true,
        sessionExpired: true,
      });
    }
  } catch {
    return errorState("No fue posible validar la sesión del taller. Inténtalo de nuevo.");
  }

  if (!(formData instanceof FormData)) return errorState("No fue posible leer la solicitud de recepción.");
  const folioId = normalizeUuid(formData.get("folioId"));
  const transferId = normalizeUuid(formData.get("transferId"));
  if (!folioId || !transferId) return errorState("El envío no es válido. Actualiza la lista.", { refreshRequired: true });
  const nipValue = formData.get("technicianNip");
  const nip = typeof nipValue === "string" ? nipValue.trim() : "";
  if (!isValidAccessCode(nip)) {
    const message = "El NIP del técnico debe contener exactamente 4 dígitos.";
    return errorState(message, { technicianNip: message });
  }

  let supabase: ReturnType<typeof createAdminClient>;
  let nipHash: string;
  try {
    nipHash = hashAccessCode(nip, "technician");
    supabase = createAdminClient();
  } catch {
    return errorState("No fue posible preparar la recepción. Inténtalo más tarde.");
  }

  let confirmation: ConfirmedWorkshopReceipt;
  try {
    const { data, error } = await supabase
      .rpc("recibir_equipo_taller_v1", {
        p_folio_id: folioId,
        p_traslado_id: transferId,
        p_nip_hash: nipHash,
      })
      .abortSignal(AbortSignal.timeout(12_000));
    if (error) return rpcErrorState(error);
    const parsed = parseConfirmation(data, folioId, transferId);
    if (!parsed) return uncertainWorkshopReceiptState();
    confirmation = parsed;
  } catch {
    return uncertainWorkshopReceiptState();
  }

  let refreshRequired = false;
  for (const path of ["/tecnico/(protected)", "/empleado/(protected)"]) {
    try { revalidatePath(path, "layout"); } catch { refreshRequired = true; }
  }
  for (const path of ["/admin/equipos", "/admin/auditorias"]) {
    try { revalidatePath(path); } catch { refreshRequired = true; }
  }
  return {
    status: "success",
    message: refreshRequired
      ? "Recepción confirmada. Actualiza la lista para consultar el equipo en taller."
      : "Recepción confirmada. El equipo ya está disponible en el taller.",
    fieldErrors: {},
    refreshRequired,
    sessionExpired: false,
    confirmation,
  };
}
