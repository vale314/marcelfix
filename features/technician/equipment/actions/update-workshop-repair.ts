"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";

import { REPAIR_STATES } from "@/features/employee/repairs/lib/folio-summary";
import { GLOBAL_FOLIO_STATES } from "@/features/employee/repairs/lib/repair-list";
import { getWorkshopSession } from "@/features/technician/auth/queries/get-workshop-session";
import { workshopFolioQuery } from "@/features/technician/equipment/lib/workshop-folio-access";
import {
  initialWorkshopRepairActionState,
  isWorkshopRepairOperation,
  parseWorkshopCurrencyCents,
  requiresWorkshopTechnicianNip,
  uncertainWorkshopRepairState,
  type WorkshopRepairActionState,
  type WorkshopRepairField,
  type WorkshopRepairOperation,
} from "@/features/technician/equipment/lib/workshop-repair-detail";
import { hashAccessCode, isValidAccessCode } from "@/lib/security/access-code";
import { createAdminClient } from "@/lib/supabase/admin";

const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const datePattern = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,6})?(?:Z|[+-]\d{2}:\d{2})$/;
const maximumPhotoBytes = 750_000;

function uuid(value: unknown) {
  return typeof value === "string" && uuidPattern.test(value.trim()) ? value.trim().toLowerCase() : null;
}

function failure(message: string, field?: WorkshopRepairField, refreshRequired = false): WorkshopRepairActionState {
  return { ...initialWorkshopRepairActionState, status: "error", message, fieldErrors: field ? { [field]: message } : {}, refreshRequired };
}

function rpcFailure(error: { code: string; message: string }): WorkshopRepairActionState {
  switch (error.message) {
    case "MF_TECHNICIAN_INVALID": return failure("El NIP no corresponde a un técnico activo.", "technicianNip");
    case "MF_REQUOTE_ALREADY_EXISTS": return failure("Este subfolio ya tiene su recotización registrada. Actualiza la reparación.", undefined, true);
    case "MF_QUOTATION_ALREADY_EXISTS": return failure("Este subfolio ya tiene una cotización. Actualiza la reparación.", undefined, true);
    case "MF_PHOTO_LIMIT": return failure("El subfolio ya tiene cuatro evidencias. Actualiza la reparación.", undefined, true);
    case "MF_PHOTO_NOT_FOUND":
    case "MF_INVALID_PHOTO": return failure("La evidencia ya no está disponible para esta operación. Actualiza la reparación.", undefined, true);
    case "MF_STALE_REPAIR": return failure("La reparación cambió desde que la abriste. Actualiza y revisa sus datos antes de continuar.", undefined, true);
    case "MF_FOLIO_NOT_AVAILABLE":
    case "MF_RECORD_NOT_FOUND": return failure("El equipo ya no está disponible en el taller. Actualiza la página.", undefined, true);
    case "MF_INVALID_REPAIR_STATE":
    case "MF_INVALID_QUOTATION_STATE": return failure("El estado de la reparación no permite esta acción. Actualiza y revisa el subfolio.", undefined, true);
    case "MF_INVALID_REQUEST": return failure("Los datos de la operación no son válidos. Actualiza la reparación.", undefined, true);
    case "MF_TRANSACTION_FAILED": return failure("La operación no se pudo completar. Actualiza la reparación.", undefined, true);
  }
  if (["55P03", "40P01", "40001", "57014"].includes(error.code)) return failure("La reparación está siendo actualizada. Actualiza la página antes de continuar.", undefined, true);
  if (["PGRST202", "42501"].includes(error.code)) return failure("Esta operación del taller no está disponible. Contacta al administrador.");
  return uncertainWorkshopRepairState();
}

function isKnownRollback(error: { code: string; message: string }) {
  return /^[0-9A-Z]{5}$/.test(error.code) && !error.code.startsWith("PGRST");
}

function parseConfirmation(value: unknown, folioId: string, repairId: string, operation: WorkshopRepairOperation): WorkshopRepairActionState["confirmation"] {
  if (typeof value !== "object" || value === null || Array.isArray(value)) return null;
  const data = value as Record<string, unknown>;
  if (
    uuid(data.folioId) !== folioId || uuid(data.repairId) !== repairId || data.operation !== operation ||
    typeof data.repairState !== "string" || !Object.hasOwn(REPAIR_STATES, data.repairState) ||
    typeof data.globalState !== "string" || !Object.hasOwn(GLOBAL_FOLIO_STATES, data.globalState) ||
    typeof data.updatedAt !== "string" || !datePattern.test(data.updatedAt) || !Number.isFinite(Date.parse(data.updatedAt)) ||
    (data.technicianName !== null && typeof data.technicianName !== "string")
  ) return null;
  const expected = { iniciar: "en_reparacion", diagnostico: "en_reparacion", cotizar: "esperando_cliente", recotizar: "esperando_cliente", finalizar: "finalizada", rechazar: "rechazada_por_tecnico", agregar_foto: "en_reparacion", eliminar_foto: "en_reparacion" } as const;
  if (
    (data.repairState !== expected[operation] &&
      !(operation === "recotizar" && data.repairState === "en_reparacion")) ||
    !["en_reparacion", "esperando_cliente", "finalizado"].includes(data.globalState)
  )
    return null;
  if (requiresWorkshopTechnicianNip(operation) && (typeof data.technicianName !== "string" || !data.technicianName.trim())) return null;
  return {
    folioId, repairId, operation,
    repairState: data.repairState as keyof typeof REPAIR_STATES,
    globalState: data.globalState as keyof typeof GLOBAL_FOLIO_STATES,
    updatedAt: data.updatedAt,
    technicianName: data.technicianName,
  };
}

function imageFormat(bytes: Uint8Array): { extension: string; contentType: string } | null {
  if (bytes.length < 12) return null;
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return { extension: "jpg", contentType: "image/jpeg" };
  if ([137, 80, 78, 71, 13, 10, 26, 10].every((byte, index) => bytes[index] === byte)) return { extension: "png", contentType: "image/png" };
  if (String.fromCharCode(...bytes.slice(0, 4)) === "RIFF" && String.fromCharCode(...bytes.slice(8, 12)) === "WEBP") return { extension: "webp", contentType: "image/webp" };
  return null;
}

export async function updateWorkshopRepair(
  previousState: WorkshopRepairActionState,
  formData: FormData,
): Promise<WorkshopRepairActionState> {
  void previousState;
  try {
    if (!(await getWorkshopSession())) return { ...failure("La sesión del taller terminó. Vuelve a iniciar sesión."), refreshRequired: true, sessionExpired: true };
  } catch { return failure("No fue posible validar la sesión del taller. Inténtalo nuevamente."); }
  if (!(formData instanceof FormData)) return failure("No fue posible leer la operación.");
  const folioId = uuid(formData.get("folioId"));
  const repairId = uuid(formData.get("repairId"));
  const operation = formData.get("operation");
  const revision = formData.get("revision");
  if (!folioId || !repairId || !isWorkshopRepairOperation(operation) || typeof revision !== "string" || !datePattern.test(revision) || !Number.isFinite(Date.parse(revision))) {
    return failure("La reparación seleccionada no es válida. Actualiza la página.", undefined, true);
  }
  const nipValue = formData.get("technicianNip");
  const nip = typeof nipValue === "string" ? nipValue.trim() : "";
  if (requiresWorkshopTechnicianNip(operation) && !isValidAccessCode(nip)) return failure("Ingresa el NIP del técnico de cuatro dígitos.", "technicianNip");

  const data: Record<string, string | number | boolean> = {};
  if (operation === "diagnostico") {
    const diagnosis = formData.get("diagnosis");
    if (typeof diagnosis !== "string" || diagnosis.length > 10_000) return failure("El diagnóstico debe tener hasta 10,000 caracteres.", "diagnosis");
    data.diagnosis = diagnosis;
  }
  if (operation === "cotizar" || operation === "recotizar") {
    const parts = parseWorkshopCurrencyCents(formData.get("parts"));
    const labor = parseWorkshopCurrencyCents(formData.get("labor"));
    if (parts === null)
      return failure(
        "Ingresa un importe de refacciones válido con hasta dos decimales.",
        "parts",
      );
    if (labor === null)
      return failure(
        "Ingresa un importe de honorarios válido con hasta dos decimales.",
        "labor",
      );
    if (parts + labor <= 0)
      return failure("El total de la cotización debe ser mayor que cero.", "parts");
    if (operation === "cotizar") {
      data.partsCents = parts;
      data.laborCents = labor;
    } else {
      if (parts + labor > 999999999999)
        return failure("El adicional excede el límite.", "parts");
      data.extraPartsCents = parts;
      data.extraLaborCents = labor;
      data.sameScope = formData.get("sameScope") === "on";
    }
  }
  if (operation === "recotizar" || operation === "rechazar") {
    const reason = formData.get("reason");
    if (typeof reason !== "string" || !reason.trim() || reason.trim().length > 5_000) return failure("Ingresa un motivo de hasta 5,000 caracteres.", "reason");
    data.reason = reason.trim();
  }
  if (operation === "eliminar_foto") {
    const photoId = uuid(formData.get("photoId"));
    if (!photoId) return failure("La evidencia seleccionada no es válida.", "photo");
    data.photoId = photoId;
  }

  let supabase: ReturnType<typeof createAdminClient>;
  let nipHash: string;
  try {
    supabase = createAdminClient();
    nipHash = requiresWorkshopTechnicianNip(operation) ? hashAccessCode(nip, "technician") : "";
  } catch { return failure("No fue posible preparar la operación. Inténtalo más tarde."); }

  let uploadedPath: string | null = null;
  if (operation === "agregar_foto") {
    const photo = formData.get("photo");
    if (!(photo instanceof File) || photo.size === 0 || photo.size > maximumPhotoBytes) return failure("Selecciona una imagen válida y espera a que termine de prepararse.", "photo");
    try {
      const bytes = new Uint8Array(await photo.arrayBuffer());
      const format = imageFormat(bytes);
      if (!format) return failure("La evidencia debe ser una imagen JPG, PNG o WebP.", "photo");
      const { data: context, error } = await workshopFolioQuery(supabase, folioId, `id, sucursal_id, repairs:reparaciones!fk_reparaciones_folio!inner(id, estado, actualizado_en)`)
        .eq("repairs.id", repairId)
        .abortSignal(AbortSignal.timeout(12_000)).maybeSingle()
        .overrideTypes<{ id: string; sucursal_id: string; repairs: Array<{ id: string; estado: string; actualizado_en: string }> } | null, { merge: false }>();
      if (error) return failure("No fue posible validar la reparación antes de guardar la evidencia.");
      const repair = context?.repairs.find((item) => item.id === repairId);
      if (!context || !repair || repair.estado !== "en_reparacion") return failure("La reparación ya no permite agregar evidencias. Actualiza la página.", undefined, true);
      if (repair.actualizado_en !== revision) return failure("La reparación cambió. Actualiza sus datos antes de agregar la evidencia.", undefined, true);
      const photoId = randomUUID();
      uploadedPath = `reparaciones/${context.sucursal_id}/${folioId}/${repairId}/${photoId}.${format.extension}`;
      const { error: uploadError } = await supabase.storage.from("fotografias").upload(uploadedPath, bytes, { contentType: format.contentType, upsert: false });
      if (uploadError) {
        try { await supabase.storage.from("fotografias").remove([uploadedPath]); } catch { /* No hay metadatos registrados. */ }
        return failure("No fue posible guardar la evidencia. Inténtalo nuevamente.", "photo");
      }
      data.photoId = photoId; data.path = uploadedPath;
    } catch {
      if (uploadedPath) { try { await supabase.storage.from("fotografias").remove([uploadedPath]); } catch { /* No se llamó a la RPC. */ } }
      return failure("No fue posible preparar la evidencia. Inténtalo nuevamente.", "photo");
    }
  }

  let confirmation: NonNullable<WorkshopRepairActionState["confirmation"]>;
  let removedPath: string | null = null;
  try {
    const { data: result, error } = await supabase.rpc("actualizar_reparacion_taller_v1", {
      p_folio_id: folioId, p_reparacion_id: repairId, p_revision: revision,
      p_operacion: operation, p_datos: data, p_nip_hash: nipHash,
    }).abortSignal(AbortSignal.timeout(12_000));
    if (error) {
      if (uploadedPath && (isKnownRollback(error) || error.code === "PGRST202")) {
        try { await supabase.storage.from("fotografias").remove([uploadedPath]); } catch { /* Se conserva el error de la operación. */ }
      }
      return rpcFailure(error);
    }
    const parsed = parseConfirmation(result, folioId, repairId, operation);
    if (!parsed) return uncertainWorkshopRepairState();
    confirmation = parsed;
    if (typeof result === "object" && result !== null && !Array.isArray(result) && "removedPath" in result && typeof result.removedPath === "string") removedPath = result.removedPath;
  } catch { return uncertainWorkshopRepairState(); }

  if (operation === "eliminar_foto" && removedPath) {
    const segments = removedPath.split("/");
    if (segments.length === 5 && segments[0] === "reparaciones" && uuid(segments[1]) && segments[2] === folioId && segments[3] === repairId && ["jpg", "png", "webp"].some((extension) => segments[4] === `${data.photoId}.${extension}`)) {
      try { await supabase.storage.from("fotografias").remove([removedPath]); } catch { /* Los metadatos ya se eliminaron. */ }
    }
  }

  let refreshRequired = false;
  for (const path of ["/tecnico/(protected)", "/empleado/(protected)"]) {
    try { revalidatePath(path, "layout"); } catch { refreshRequired = true; }
  }
  for (const path of ["/admin/equipos", "/admin/auditorias"]) {
    try { revalidatePath(path); } catch { refreshRequired = true; }
  }
  const messages: Record<WorkshopRepairOperation, string> = {
    iniciar: "La reparación está en proceso.",
    diagnostico: "Diagnóstico actualizado.",
    cotizar: "Cotización registrada. Está pendiente la respuesta del cliente.",
    recotizar:
      confirmation.repairState === "en_reparacion"
        ? "Recotización autorizada. Continúa con la reparación."
        : "Recotización registrada. La reparación queda esperando al cliente.",
    finalizar: "Reparación finalizada.",
    rechazar: "Reparación rechazada por técnico.",
    agregar_foto: "Evidencia agregada.",
    eliminar_foto: "Evidencia eliminada.",
  };
  return { status: "success", message: messages[operation], fieldErrors: {}, refreshRequired, sessionExpired: false, confirmation };
}
