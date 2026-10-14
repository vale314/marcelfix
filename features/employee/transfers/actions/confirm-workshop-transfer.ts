"use server";

import { revalidatePath } from "next/cache";

import {
  getEmployeeSessionBranch,
  type EmployeeSessionBranch,
} from "@/features/employee/auth/queries/get-employee-session-branch";
import {
  MAX_WORKSHOP_TRANSFER_BATCH_SIZE,
  WORKSHOP_TRANSFER_DESTINATION,
  WORKSHOP_TRANSFER_DIRECTION,
  type ConfirmedWorkshopTransfer,
  type ConfirmedWorkshopTransferItem,
  type ConfirmWorkshopTransferState,
} from "@/features/employee/transfers/lib/transfer-confirmation";
import { hashAccessCode, isValidAccessCode } from "@/lib/security/access-code";
import { createAdminClient } from "@/lib/supabase/admin";

const uuidPattern =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

const timestampPattern =
  /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,6})?(?:Z|[+-]\d{2}:\d{2})$/;

type TransferRpcError = Readonly<{
  code: string;
  message: string;
  details: string;
}>;

function errorState(
  message: string,
  options: { refreshRequired?: boolean; employeeNip?: string } = {},
): ConfirmWorkshopTransferState {
  return {
    status: "error",
    message,
    fieldErrors: options.employeeNip
      ? { employeeNip: options.employeeNip }
      : {},
    refreshRequired: options.refreshRequired ?? false,
    confirmation: null,
  };
}

function uncertainResultState(): ConfirmWorkshopTransferState {
  return errorState(
    "No fue posible confirmar el resultado del envío. Actualiza la lista y revisa el estado de los folios antes de intentarlo nuevamente.",
    { refreshRequired: true },
  );
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function normalizeUuid(value: unknown): string | null {
  if (typeof value !== "string") return null;

  const normalized = value.trim().toLowerCase();
  return uuidPattern.test(normalized) ? normalized : null;
}

function parseFolioIds(formData: FormData): string[] | null {
  const raw = formData.get("folioIds");
  if (typeof raw !== "string" || raw.length > 5_000) return null;

  let values: unknown;
  try {
    values = JSON.parse(raw);
  } catch {
    return null;
  }

  if (
    !Array.isArray(values) ||
    values.length === 0 ||
    values.length > MAX_WORKSHOP_TRANSFER_BATCH_SIZE
  ) {
    return null;
  }

  const ids: string[] = [];

  for (const value of values) {
    const id = normalizeUuid(value);
    if (!id) return null;
    ids.push(id);
  }

  return new Set(ids).size === ids.length ? ids : null;
}

function parseConfirmation(
  value: unknown,
  branchId: string,
  requestedFolioIds: readonly string[],
): ConfirmedWorkshopTransfer | null {
  if (!isRecord(value)) return null;

  const confirmedBranchId = normalizeUuid(value.branchId);
  const employeeId = normalizeUuid(value.employeeId);

  if (
    confirmedBranchId !== branchId ||
    !employeeId ||
    typeof value.branchName !== "string" ||
    typeof value.employeeName !== "string" ||
    value.destination !== WORKSHOP_TRANSFER_DESTINATION ||
    value.direction !== WORKSHOP_TRANSFER_DIRECTION ||
    typeof value.sentAt !== "string" ||
    !timestampPattern.test(value.sentAt) ||
    !Number.isFinite(Date.parse(value.sentAt)) ||
    value.count !== requestedFolioIds.length ||
    !Array.isArray(value.items) ||
    value.items.length !== requestedFolioIds.length
  ) {
    return null;
  }

  const pendingFolioIds = new Set(requestedFolioIds);
  const transferIds = new Set<string>();
  const items: ConfirmedWorkshopTransferItem[] = [];

  for (const item of value.items) {
    if (!isRecord(item)) return null;

    const folioId = normalizeUuid(item.folioId);
    const transferId = normalizeUuid(item.transferId);

    if (
      !folioId ||
      !transferId ||
      !pendingFolioIds.delete(folioId) ||
      transferIds.has(transferId) ||
      typeof item.folio !== "string" ||
      typeof item.brand !== "string" ||
      typeof item.model !== "string"
    ) {
      return null;
    }

    transferIds.add(transferId);
    items.push({
      transferId,
      folioId,
      folio: item.folio,
      brand: item.brand,
      model: item.model,
    });
  }

  if (pendingFolioIds.size !== 0) return null;

  return {
    branchId,
    branchName: value.branchName,
    employeeId,
    employeeName: value.employeeName,
    destination: WORKSHOP_TRANSFER_DESTINATION,
    direction: WORKSHOP_TRANSFER_DIRECTION,
    sentAt: value.sentAt,
    count: items.length,
    items,
  };
}

function getAffectedFolio(
  details: string,
  requestedFolioIds: readonly string[],
): string | null {
  try {
    const value: unknown = JSON.parse(details);
    if (!isRecord(value)) return null;

    const folioId = normalizeUuid(value.folioId);

    return folioId &&
      requestedFolioIds.includes(folioId) &&
      typeof value.folio === "string"
      ? value.folio.trim() || null
      : null;
  } catch {
    return null;
  }
}

function rpcErrorState(
  error: TransferRpcError,
  requestedFolioIds: readonly string[],
): ConfirmWorkshopTransferState {
  const affectedFolio = getAffectedFolio(error.details, requestedFolioIds);
  const subject = affectedFolio
    ? `El folio ${affectedFolio}`
    : "Uno de los folios seleccionados";

  const refresh = { refreshRequired: true };

  switch (error.message) {
    case "MF_EMPLOYEE_INVALID": {
      const message = "El NIP no corresponde a un empleado activo.";
      return errorState(message, { employeeNip: message });
    }

    case "MF_BRANCH_INVALID":
      return errorState(
        "La sucursal ya no está activa. Vuelve a iniciar sesión.",
        refresh,
      );

    case "MF_INVALID_REQUEST":
      return errorState(
        "La selección no es válida. Actualiza la lista.",
        refresh,
      );

    case "MF_RECORD_NOT_FOUND":
      return errorState(
        "Uno de los folios ya no está disponible en esta sucursal. Actualiza la lista.",
        refresh,
      );

    case "MF_TRANSFER_ALREADY_EXISTS":
      return errorState(
        `${subject} ya tiene un traslado registrado. Actualiza la lista.`,
        refresh,
      );

    case "MF_TRANSFER_NOT_ELIGIBLE":
      return errorState(
        `${subject} ya no cumple las condiciones de envío. No se envió ningún equipo de este lote. Actualiza la lista.`,
        refresh,
      );

    case "MF_TRANSACTION_FAILED":
      return errorState(
        "No fue posible completar el lote. No se registró ningún envío. Actualiza la lista antes de intentarlo nuevamente.",
        refresh,
      );
  }

  if (["55P03", "40P01", "57014"].includes(error.code)) {
    return errorState(
      "El lote no pudo procesarse en este momento. Actualiza la lista antes de intentarlo nuevamente.",
      refresh,
    );
  }

  if (
    error.code === "23505" &&
    error.message.includes("uq_traslados_folio_direccion")
  ) {
    return errorState(
      "Uno de los folios ya tiene un traslado registrado. Actualiza la lista.",
      refresh,
    );
  }

  if (["PGRST202", "42501"].includes(error.code)) {
    return errorState(
      "El envío al taller no está disponible en este momento. Contacta al administrador.",
    );
  }

  return uncertainResultState();
}

export async function confirmWorkshopTransfer(
  previousState: ConfirmWorkshopTransferState,
  formData: FormData,
): Promise<ConfirmWorkshopTransferState> {
  void previousState;

  let branch: EmployeeSessionBranch | null;

  try {
    branch = await getEmployeeSessionBranch();
  } catch {
    return errorState(
      "No fue posible validar la sesión de la sucursal. Inténtalo de nuevo.",
    );
  }

  if (!branch) {
    return errorState(
      "Tu sesión de sucursal terminó. Vuelve a iniciar sesión.",
      {
        refreshRequired: true,
      },
    );
  }

  if (!(formData instanceof FormData)) {
    return errorState("No fue posible leer la solicitud de envío.");
  }

  const folioIds = parseFolioIds(formData);

  if (!folioIds) {
    return errorState(
      `Selecciona entre 1 y ${MAX_WORKSHOP_TRANSFER_BATCH_SIZE} folios distintos para enviar.`,
    );
  }

  const nipValue = formData.get("employeeNip");
  const employeeNip = typeof nipValue === "string" ? nipValue.trim() : "";

  if (!isValidAccessCode(employeeNip)) {
    const message = "El NIP del empleado debe contener exactamente 4 dígitos.";
    return errorState(message, { employeeNip: message });
  }

  let supabase: ReturnType<typeof createAdminClient>;
  let nipHash: string;

  try {
    nipHash = hashAccessCode(employeeNip, "employee");
    supabase = createAdminClient();
  } catch {
    return errorState(
      "No fue posible preparar el envío. No se registró ningún traslado. Inténtalo más tarde.",
    );
  }

  let confirmation: ConfirmedWorkshopTransfer;

  try {
    const { data, error } = await supabase
      .rpc("confirmar_envio_taller_v1", {
        p_sucursal_id: branch.id,
        p_folio_ids: folioIds,
        p_nip_hash: nipHash,
      })
      .abortSignal(AbortSignal.timeout(12_000));

    if (error) return rpcErrorState(error, folioIds);

    const parsed = parseConfirmation(data, branch.id, folioIds);
    if (!parsed) return uncertainResultState();

    confirmation = parsed;
  } catch {
    return uncertainResultState();
  }

  let refreshRequired = false;

  for (const path of ["/empleado/(protected)", "/tecnico/(protected)"]) {
    try {
      revalidatePath(path, "layout");
    } catch {
      refreshRequired = true;
    }
  }

  for (const path of ["/admin/equipos", "/admin/auditorias"]) {
    try {
      revalidatePath(path);
    } catch {
      refreshRequired = true;
    }
  }

  const message =
    confirmation.count === 1
      ? "Se confirmó el envío de 1 equipo al taller."
      : `Se confirmó el envío de ${confirmation.count} equipos al taller.`;

  return {
    status: "success",
    message: refreshRequired
      ? `${message} Actualiza la lista después de generar el manifiesto.`
      : message,
    fieldErrors: {},
    refreshRequired,
    confirmation,
  };
}
