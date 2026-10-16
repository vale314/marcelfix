"use server";

import { revalidatePath } from "next/cache";

import { getEmployeeSessionBranch } from "@/features/employee/auth/queries/get-employee-session-branch";
import {
  initialDeliveryActionState, normalizeBranchScannedFolio,
  type DeliveryActionState, type DeliveryConfirmation, type DeliveryOperation, type DeliveryRevision,
} from "@/features/employee/deliveries/lib/customer-deliveries";
import { findEmployeeIncomingFolio } from "@/features/employee/deliveries/queries/get-employee-deliveries";
import { hashAccessCode, isValidAccessCode } from "@/lib/security/access-code";
import { createAdminClient } from "@/lib/supabase/admin";

const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
function failure(message: string, refreshRequired = false, nipError: string | null = null): DeliveryActionState {
  return { ...initialDeliveryActionState, status: "error", message, refreshRequired, nipError };
}
function uncertain() {
  return failure("No fue posible confirmar el resultado. Actualiza el equipo y revisa el pago, la recepción o la entrega antes de intentarlo otra vez.", true);
}
function read(form: FormData, name: string) {
  const value = form.get(name);
  return typeof value === "string" ? value : "";
}
function revision(value: string): DeliveryRevision | null {
  if (value.length > 500) return null;
  try {
    const parsed: unknown = JSON.parse(value);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return null;
    const r = parsed as Record<string, unknown>;
    if (typeof r.updatedAt !== "string" || r.updatedAt.length > 64 || !Number.isFinite(Date.parse(r.updatedAt))) return null;
    for (const key of ["totalCents", "paidCents", "balanceCents"] as const) {
      if (typeof r[key] !== "number" || !Number.isSafeInteger(r[key]) || r[key] < 0) return null;
    }
    return { updatedAt: r.updatedAt, totalCents: r.totalCents as number,
      paidCents: r.paidCents as number, balanceCents: r.balanceCents as number };
  } catch { return null; }
}
function confirmation(value: unknown, folioId: string, operation: DeliveryOperation): DeliveryConfirmation | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const c = value as Record<string, unknown>;
  if (c.operation !== operation || c.folioId !== folioId || typeof c.folio !== "string" || !c.folio
    || typeof c.employeeName !== "string" || !c.employeeName.trim()
    || typeof c.occurredAt !== "string" || !Number.isFinite(Date.parse(c.occurredAt))) return null;
  const amount = operation === "payment" ? c.amountCents : 0;
  if (typeof amount !== "number" || !Number.isSafeInteger(amount) || amount < 0
    || (operation === "payment" && amount === 0)) return null;
  return { operation, folioId, folio: c.folio, employeeName: c.employeeName, occurredAt: c.occurredAt, amountCents: amount };
}
function databaseFailure(error: { code?: string; message?: string }) {
  if (error.message === "NIP_INVALIDO") return failure("No se encontró un empleado activo con ese NIP.", false, "Revisa el NIP del empleado.");
  const messages: Record<string, string> = {
    SUCURSAL_NO_DISPONIBLE: "La sucursal ya no está disponible. Vuelve a iniciar sesión.",
    EQUIPO_NO_DISPONIBLE: "El equipo ya cambió de estado o no está disponible para esta operación. Actualiza la pantalla.",
    REVISION_DESACTUALIZADA: "El presupuesto o los pagos cambiaron. Actualiza el equipo y revisa el saldo antes de continuar.",
    PRESUPUESTO_NO_CONFIRMADO: "Falta un presupuesto final autorizado. Revisa las reparaciones antes de cobrar o entregar.",
    YA_LIQUIDADO: "El equipo ya no tiene saldo pendiente. Actualiza la pantalla.",
    LIQUIDACION_EXISTENTE: "Este folio ya tiene una liquidación. Actualiza y revisa los pagos registrados.",
    SALDO_PENDIENTE: "Primero debes liquidar el saldo del equipo.",
    CONFIRMACION_REQUERIDA: "Confirma la entrega física del equipo antes de continuar.",
    NOTAS_DEMASIADO_LARGAS: "Las observaciones deben tener como máximo 1,000 caracteres.",
    DATOS_INVALIDOS: "Revisa los datos de la operación.",
    IMPORTE_NO_VALIDO: "El importe supera el límite permitido para una liquidación.",
    FECHA_NO_VALIDA: "Las fechas del equipo o del traslado no son válidas. Contacta al administrador.",
    OPERACION_INCOMPLETA: "La operación no se guardó completa. Actualiza la pantalla antes de intentarlo nuevamente.",
  };
  if (error.message && messages[error.message]) {
    return failure(messages[error.message], !["CONFIRMACION_REQUERIDA", "NOTAS_DEMASIADO_LARGAS", "DATOS_INVALIDOS"].includes(error.message));
  }
  if (error.code === "23505") return failure("La operación ya tiene un registro. Actualiza el equipo antes de continuar.", true);
  console.error("No se recibió una confirmación de la operación de entregas:", error.code ?? "SIN_CODIGO");
  return uncertain();
}
async function perform(operation: DeliveryOperation, form: FormData): Promise<DeliveryActionState> {
  let branch: Awaited<ReturnType<typeof getEmployeeSessionBranch>>;
  try { branch = await getEmployeeSessionBranch(); }
  catch { return failure("No fue posible validar tu sesión. Inténtalo nuevamente."); }
  if (!branch) return { ...failure("La sesión de sucursal terminó. Vuelve a iniciar sesión."), sessionExpired: true };
  if (!(form instanceof FormData)) return failure("La solicitud no es válida. Actualiza la pantalla.", true);
  const folioId = read(form, "folioId").trim().toLowerCase();
  const transferId = read(form, "transferId").trim().toLowerCase();
  if (!uuidPattern.test(folioId) || (operation === "receipt" && !uuidPattern.test(transferId))) {
    return failure("No fue posible identificar el equipo. Actualiza la pantalla.", true);
  }
  const reviewed = operation === "receipt" ? null : revision(read(form, "revision"));
  if (operation !== "receipt" && !reviewed) return failure("Actualiza el equipo para revisar el saldo vigente.", true);
  const method = read(form, "paymentMethod");
  if (operation === "payment" && !["efectivo", "tarjeta", "transferencia"].includes(method)) return failure("Selecciona el método de pago.");
  const confirmed = read(form, "physicalConfirmation") === "true";
  if (operation !== "payment" && !confirmed) return failure("Confirma que el equipo se recibió o se entrega físicamente.");
  const notes = read(form, "observations").trim();
  if (notes.length > 1000) return failure("Las observaciones deben tener como máximo 1,000 caracteres.");
  const nip = read(form, "employeeNip").trim();
  if (!isValidAccessCode(nip)) return failure("Revisa el NIP ingresado.", false, "El NIP debe contener exactamente 4 dígitos.");
  let supabase: ReturnType<typeof createAdminClient>;
  let nipHash: string;
  try { nipHash = hashAccessCode(nip, "employee"); supabase = createAdminClient(); }
  catch { return failure("No fue posible preparar la operación. Contacta al administrador."); }
  let saved: DeliveryConfirmation | null;
  try {
    const common = { p_sucursal_id: branch.id, p_folio_id: folioId, p_nip_hash: nipHash };
    const query = operation === "receipt"
      ? supabase.rpc("recibir_equipo_sucursal_v1", { ...common, p_traslado_id: transferId })
      : operation === "payment"
        ? supabase.rpc("registrar_liquidacion_folio_v1", { ...common, p_revision: reviewed!, p_metodo_pago: method })
        : supabase.rpc("entregar_equipo_cliente_v1", { ...common, p_revision: reviewed!, p_observaciones: notes, p_confirmado: confirmed });
    const { data, error } = await query.abortSignal(AbortSignal.timeout(12_000));
    if (error) return databaseFailure(error);
    saved = confirmation(data, folioId, operation);
    if (!saved) return uncertain();
  } catch { return uncertain(); }
  // La transacción ya se confirmó; una falla de caché nunca se anuncia como un cobro fallido.
  let refreshRequired = false;
  for (const path of ["/empleado", "/empleado/entregas", `/empleado/entregas/${folioId}`,
    "/empleado/recibir-equipo", `/empleado/recibir-equipo/${folioId}`, "/empleado/traslados",
    "/empleado/reparaciones", `/empleado/reparaciones/${folioId}`, "/admin", "/admin/equipos", "/admin/auditorias", "/admin/empleados"]) {
    try { revalidatePath(path); } catch { refreshRequired = true; }
  }
  return { ...initialDeliveryActionState, status: "success", refreshRequired, confirmation: saved,
    message: operation === "receipt" ? "Equipo recibido en sucursal. Ya está listo para entregar."
      : operation === "payment" ? "Liquidación registrada correctamente." : "Equipo entregado al cliente." };
}

export async function registerCustomerSettlement(previous: DeliveryActionState, form: FormData) {
  void previous; return perform("payment", form);
}
export async function deliverCustomerEquipment(previous: DeliveryActionState, form: FormData) {
  void previous; return perform("delivery", form);
}
export async function receiveBranchEquipment(previous: DeliveryActionState, form: FormData) {
  void previous; return perform("receipt", form);
}
export async function lookupBranchIncomingFolio(value: string): Promise<
  { status: "success"; folioId: string } | { status: "error"; message: string; sessionExpired: boolean }
> {
  const folio = normalizeBranchScannedFolio(value);
  if (!folio) return { status: "error", message: "Escribe o escanea un folio válido, por ejemplo MF-00001.", sessionExpired: false };
  try {
    const result = await findEmployeeIncomingFolio(folio);
    if (result.status === "success") return result;
    return { status: "error", sessionExpired: result.status === "session_expired", message:
      result.status === "session_expired" ? "La sesión terminó. Vuelve a iniciar sesión."
        : "No hay un regreso pendiente para este folio en tu sucursal. Revisa si ya fue recibido." };
  } catch { return { status: "error", message: "No fue posible consultar el folio. Inténtalo nuevamente.", sessionExpired: false }; }
}
