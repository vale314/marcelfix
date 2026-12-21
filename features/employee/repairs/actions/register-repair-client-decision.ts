"use server";

import { decryptSensitiveValue } from "@/lib/security/sensitive-data";
import { revalidatePath } from "next/cache";

import type { EmployeeAuditAction } from "@/features/admin/employees/lib/employee-audit-catalog";
import { getEmployeeSessionBranch } from "@/features/employee/auth/queries/get-employee-session-branch";
import type {
  RepairClientDecision,
  RepairDecisionTarget,
} from "@/features/employee/repairs/lib/repair-detail";
import { hashAccessCode, isValidAccessCode } from "@/lib/security/access-code";
import { createAdminClient } from "@/lib/supabase/admin";

export type RegisterRepairClientDecisionState = {
  status: "idle" | "error" | "success";
  message: string | null;
  fieldErrors: {
    employeeNip?: string;
  };
  refreshRequired: boolean;
};

type QuotationRevision = {
  priceCents: number;
  quotedAt: string;
  extraCents: number | null;
  extraReason: string | null;
  extraQuotedAt: string | null;
};

const uuidPattern =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const timestampPattern =
  /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,6})?(?:Z|[+-]\d{2}:\d{2})$/;

function failure(
  message: string,
  refreshRequired = false,
  fieldErrors: RegisterRepairClientDecisionState["fieldErrors"] = {},
): RegisterRepairClientDecisionState {
  return { status: "error", message, fieldErrors, refreshRequired };
}

function readString(formData: FormData, name: string) {
  const value = formData.get(name);
  return typeof value === "string" ? value : "";
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isValidCents(value: unknown): value is number {
  return typeof value === "number" && Number.isSafeInteger(value) && value >= 0;
}

function isValidTimestamp(value: unknown): value is string {
  return (
    typeof value === "string" &&
    timestampPattern.test(value) &&
    Number.isFinite(Date.parse(value))
  );
}

function parseRevision(
  raw: string,
  target: RepairDecisionTarget,
  expected: { branch: string; folioId: string; repairId: string; quotationId: string },
): QuotationRevision | null {
  if (!raw || raw.length > 20_000) {
    return null;
  }

  let value: unknown;

  try {
    value = JSON.parse(decryptSensitiveValue(raw) ?? "null");
  } catch {
    return null;
  }

  if (
    !isRecord(value) ||
    value.purpose !== "repair-decision-v1" ||
    value.branch !== expected.branch ||
    value.folioId !== expected.folioId ||
    value.repairId !== expected.repairId ||
    value.quotationId !== expected.quotationId
  ) {
    return null;
  }

  const { priceCents, quotedAt, extraCents, extraReason, extraQuotedAt } = value;

  if (
    !isValidCents(priceCents) ||
    !Number.isSafeInteger(priceCents) ||
    priceCents <= 0 ||
    !isValidTimestamp(quotedAt)
  ) {
    return null;
  }

  if (target === "quotation") {
    if (extraCents !== null || extraReason !== null || extraQuotedAt !== null) {
      return null;
    }

    return {
      priceCents,
      quotedAt,
      extraCents: null,
      extraReason: null,
      extraQuotedAt: null,
    };
  }

  if (
    !isValidCents(extraCents) ||
    extraCents < 0 ||
    typeof extraReason !== "string" ||
    !extraReason.trim() ||
    !isValidTimestamp(extraQuotedAt)
  ) {
    return null;
  }

  // Conservamos las fechas y el motivo tal como llegaron de la base de datos.
  // Convertir las fechas con toISOString() perdería los microsegundos.
  return {
    priceCents,
    quotedAt,
    extraCents,
    extraReason,
    extraQuotedAt,
  };
}

function unconfirmedResult() {
  return failure(
    "No fue posible confirmar el registro. Actualiza la pantalla y revisa el estado antes de intentarlo nuevamente.",
    true,
  );
}

function databaseFailure(error: { code: string; message: string }) {
  if (error.code === "P0001") {
    switch (error.message) {
      case "MF_EMPLOYEE_INVALID":
        return failure("Revisa el NIP ingresado.", false, {
          employeeNip: "El NIP no corresponde a un empleado activo.",
        });

      case "MF_BRANCH_INVALID":
        return failure(
          "La sesión de la sucursal ya no es válida. Vuelve a iniciar sesión.",
          true,
        );

      case "MF_RECORD_NOT_FOUND":
        return failure(
          "La reparación no está disponible para esta sucursal. Actualiza la pantalla.",
          true,
        );

      case "MF_ALREADY_RESPONDED":
        return failure(
          "Esta cotización ya tiene una respuesta registrada. Actualiza la pantalla para consultarla.",
          true,
        );

      case "MF_STALE_QUOTATION":
        return failure(
          "El presupuesto cambió. Revísalo nuevamente antes de registrar la respuesta del cliente.",
          true,
        );

      case "MF_QUOTATION_INCOMPLETE":
        return failure(
          "El equipo todavía necesita una cotización técnica completa. Actualiza la pantalla.",
          true,
        );

      case "MF_FOLIO_NOT_AVAILABLE":
      case "MF_INVALID_REPAIR_STATE":
        return failure(
          "El estado del equipo o de la reparación cambió y ya no admite esta respuesta. Actualiza la pantalla.",
          true,
        );

      case "MF_REQUOTE_OUTSIDE_WORKSHOP":
        return failure(
          "Solo se puede responder un adicional mientras el equipo está en el taller. Actualiza la pantalla.",
          true,
        );

      case "MF_INVALID_REQUEST":
        return failure(
          "No fue posible validar el presupuesto. Actualiza la pantalla y revísalo nuevamente.",
          true,
        );
    }
  }

  if (["55P03", "40P01", "57014"].includes(error.code)) {
    return failure(
      "El equipo se está actualizando. Revisa el presupuesto e inténtalo nuevamente.",
      true,
    );
  }

  console.error("No fue posible registrar la respuesta del cliente.", {
    code: error.code,
  });

  if (error.code === "PGRST202") {
    return failure(
      "El registro de respuestas todavía no está disponible. Contacta al administrador.",
    );
  }

  return unconfirmedResult();
}

function isConfirmedResult(
  value: unknown,
  folioId: string,
  repairId: string,
  target: RepairDecisionTarget,
  decision: RepairClientDecision,
) {
  return (
    isRecord(value) &&
    value.folioId === folioId &&
    value.repairId === repairId &&
    value.target === target &&
    value.response === decision &&
    (decision === "autorizada"
      ? value.repairState === "autorizada" ||
        (target === "requote" && value.repairState === "en_reparacion")
      : value.repairState === "rechazada_por_cliente")
  );
}

export async function registerRepairClientDecision(
  previousState: RegisterRepairClientDecisionState,
  formData: FormData,
): Promise<RegisterRepairClientDecisionState> {
  void previousState;

  let branch: Awaited<ReturnType<typeof getEmployeeSessionBranch>>;

  try {
    branch = await getEmployeeSessionBranch();
  } catch {
    console.error(
      "No fue posible validar la sesión al responder una cotización.",
    );

    return failure("No fue posible validar tu sesión. Inténtalo nuevamente.");
  }

  if (!branch) {
    return failure(
      "La sesión de la sucursal ya no es válida. Vuelve a iniciar sesión.",
      true,
    );
  }

  if (!(formData instanceof FormData)) {
    return failure("La solicitud no es válida. Actualiza la pantalla.", true);
  }

  const folioId = readString(formData, "folioId").trim().toLowerCase();
  const repairId = readString(formData, "repairId").trim().toLowerCase();
  const quotationId = readString(formData, "quotationId").trim().toLowerCase();
  const target = readString(formData, "target");
  const decision = readString(formData, "decision");

  if (
    !uuidPattern.test(folioId) ||
    !uuidPattern.test(repairId) ||
    !uuidPattern.test(quotationId) ||
    (target !== "quotation" && target !== "requote") ||
    (decision !== "autorizada" && decision !== "rechazada")
  ) {
    return failure("La solicitud no es válida. Actualiza la pantalla.", true);
  }

  const revision = parseRevision(readString(formData, "revision"), target, {
    branch: branch.id,
    folioId,
    repairId,
    quotationId,
  });

  if (!revision) {
    return failure(
      "No fue posible validar el presupuesto. Actualiza la pantalla y revísalo nuevamente.",
      true,
    );
  }

  const employeeNip = readString(formData, "employeeNip").trim();

  if (!isValidAccessCode(employeeNip)) {
    return failure("Revisa el NIP ingresado.", false, {
      employeeNip: "El NIP debe contener exactamente 4 dígitos.",
    });
  }

  let supabase: ReturnType<typeof createAdminClient>;
  let nipHash: string;

  try {
    nipHash = hashAccessCode(employeeNip, "employee");
    supabase = createAdminClient();
  } catch {
    console.error(
      "No fue posible preparar el registro de la respuesta del cliente.",
    );

    return failure(
      "No fue posible preparar el registro. Contacta al administrador.",
    );
  }

  const auditAction: EmployeeAuditAction =
    decision === "autorizada" ? "Registró autorización" : "Registró rechazo";

  try {
    const { data, error } = await supabase
      .rpc("registrar_respuesta_cotizacion_v1", {
        p_sucursal_id: branch.id,
        p_folio_id: folioId,
        p_reparacion_id: repairId,
        p_cotizacion_id: quotationId,
        p_nip_hash: nipHash,
        p_objetivo: target,
        p_respuesta: decision,
        p_revision: revision,
        p_accion_auditoria: auditAction,
      })
      .abortSignal(AbortSignal.timeout(12_000));

    if (error) {
      return databaseFailure(error);
    }

    if (!isConfirmedResult(data, folioId, repairId, target, decision)) {
      console.error("La transacción no devolvió una confirmación válida.");

      return unconfirmedResult();
    }
  } catch {
    console.error(
      "Se interrumpió la confirmación de la respuesta del cliente.",
    );

    return unconfirmedResult();
  }

  // La respuesta ya se guardó. Una falla al actualizar la caché no debe
  // presentarse como si la transacción hubiera fallado.
  const paths = [
    "/empleado",
    "/empleado/reparaciones",
    `/empleado/reparaciones/${folioId}`,
    `/empleado/reparaciones/${folioId}/reparaciones/${repairId}`,
    "/admin/equipos",
    "/admin/auditorias",
  ];

  let refreshRequired = false;

  for (const path of paths) {
    try {
      revalidatePath(path);
    } catch {
      refreshRequired = true;
    }
  }

  if (refreshRequired) {
    console.error(
      "La respuesta se guardó, pero no se actualizaron todas las pantallas.",
    );
  }

  const message = refreshRequired
    ? "La respuesta quedó registrada. Actualiza la pantalla para consultar el resultado."
    : decision === "rechazada"
      ? "Rechazo del cliente registrado. La reparación queda excluida del total del equipo."
      : target === "requote"
        ? "Adicional autorizado. La reparación vuelve a estar en proceso en el taller."
        : "Autorización del cliente registrada.";

  return { status: "success", message, fieldErrors: {}, refreshRequired };
}
