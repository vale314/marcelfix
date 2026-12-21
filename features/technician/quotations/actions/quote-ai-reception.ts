"use server";

import { revalidatePath } from "next/cache";

import { getWorkshopSession } from "@/features/technician/auth/queries/get-workshop-session";
import {
  isQuotationDate,
  isQuotationUuid,
  parseQuoteAiReceptionConfirmation,
  quotationAmountInCents,
  type QuoteAiReceptionConfirmation,
} from "@/features/technician/quotations/lib/pending-ai-quotations";
import { hashAccessCode, isValidAccessCode } from "@/lib/security/access-code";
import { createAdminClient } from "@/lib/supabase/admin";

export type QuoteAiReceptionInput = {
  folioId: string;
  revision: string;
  technicianNip: string;
  items: Array<{ repairId: string; partsAmount: number; laborAmount: number }>;
};

export type QuoteAiReceptionResult =
  | { status: "success"; data: QuoteAiReceptionConfirmation; refreshRequired: boolean }
  | { status: "error"; code: "unauthorized" | "invalid_request" | "invalid_nip" | "stale" | "unavailable" | "uncertain" | "internal_error"; message: string };

function invalidInput(): QuoteAiReceptionResult {
  return { status: "error", code: "invalid_request", message: "Revisa los importes y actualiza la solicitud antes de continuar." };
}

export async function quoteAiReception(input: QuoteAiReceptionInput): Promise<QuoteAiReceptionResult> {
  if (!input || typeof input !== "object" || Array.isArray(input) ||
    !isQuotationUuid(input.folioId) || !isQuotationDate(input.revision) ||
    !Array.isArray(input.items) || input.items.length < 1 || input.items.length > 40) return invalidInput();
  const folioId = input.folioId.toLowerCase();
  const nip = typeof input.technicianNip === "string" ? input.technicianNip.trim() : "";
  if (!isValidAccessCode(nip)) {
    return { status: "error", code: "invalid_nip", message: "Ingresa tu NIP de técnico de 4 dígitos." };
  }
  const repairs: Array<{ repairId: string; partsCents: number; laborCents: number }> = [];
  for (const item of input.items) {
    if (!item || typeof item !== "object" || !isQuotationUuid(item.repairId)) return invalidInput();
    const partsCents = quotationAmountInCents(item.partsAmount);
    const laborCents = quotationAmountInCents(item.laborAmount);
    if (partsCents === null || laborCents === null || partsCents + laborCents <= 0 ||
      partsCents + laborCents > 999_999_999_999) return invalidInput();
    repairs.push({ repairId: item.repairId.toLowerCase(), partsCents, laborCents });
  }
  if (new Set(repairs.map(item => item.repairId)).size !== repairs.length) return invalidInput();

  let confirmation: QuoteAiReceptionConfirmation;
  try {
    if (!await getWorkshopSession()) {
      return { status: "error", code: "unauthorized", message: "La sesión del taller ya no es válida. Vuelve a iniciar sesión." };
    }
    const { data, error } = await createAdminClient().rpc("cotizar_recepcion_ia_v1", {
      p_folio_id: folioId,
      p_revision: input.revision,
      p_nip_hash: hashAccessCode(nip, "technician"),
      p_reparaciones: repairs,
    }).abortSignal(AbortSignal.timeout(12_000));
    if (error) {
      if (error.message === "MF_TECHNICIAN_INVALID") {
        return { status: "error", code: "invalid_nip", message: "El NIP no corresponde a un técnico activo." };
      }
      if (error.message === "MF_STALE_RECEPTION" || ["55P03", "40P01", "40001"].includes(error.code)) {
        return { status: "error", code: "stale", message: "La recepción cambió. Actualiza y revisa la solicitud antes de cotizar." };
      }
      if (["MF_AI_RECEPTION_NOT_AVAILABLE", "MF_RECORD_NOT_FOUND"].includes(error.message)) {
        return { status: "error", code: "unavailable", message: "Esta recepción ya no está pendiente de cotización técnica. Actualiza la página." };
      }
      if (error.message === "MF_INVALID_REQUEST" || ["22P02", "22003", "22007", "22008"].includes(error.code)) return invalidInput();
      console.error("Error al cotizar una recepción de IA:", error.code);
      return { status: "error", code: "uncertain", message: "No se pudo confirmar el resultado. Actualiza la solicitud para comprobar si la cotización quedó guardada." };
    }
    const parsed = parseQuoteAiReceptionConfirmation(data, folioId, repairs.map(item => item.repairId));
    if (!parsed) {
      return { status: "error", code: "uncertain", message: "No se pudo confirmar el resultado. Actualiza la solicitud antes de continuar." };
    }
    confirmation = parsed;
  } catch {
    console.error("No fue posible confirmar la cotización técnica de una recepción de IA.");
    return { status: "error", code: "uncertain", message: "No se pudo confirmar el resultado. Actualiza la solicitud antes de continuar." };
  }

  let refreshRequired = false;
  for (const path of ["/tecnico/(protected)", "/empleado/(protected)"]) {
    try { revalidatePath(path, "layout"); } catch { refreshRequired = true; }
  }
  for (const path of ["/admin/equipos", "/admin/auditorias"]) {
    try { revalidatePath(path); } catch { refreshRequired = true; }
  }
  return { status: "success", data: confirmation, refreshRequired };
}
