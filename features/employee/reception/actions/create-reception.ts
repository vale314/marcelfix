"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";

import type { CreatedReceptionResult } from "@/features/employee/reception/components/reception-success";
import type { LiveQuotationRequestPayload } from "@/features/quotations/lib/live-quotation-protocol";
import { getEmployeeSessionBranch } from "@/features/employee/auth/queries/get-employee-session-branch";
import {
  verifyReceptionRequestToken,
  verifyReceptionTechnicalQuotation,
  verifyAiReceptionQuotationToken,
} from "@/lib/security/live-quotation-token";
import { hashAccessCode, isValidAccessCode } from "@/lib/security/access-code";
import { encryptSensitiveValue } from "@/lib/security/sensitive-data";
import { createAdminClient } from "@/lib/supabase/admin";

const photographsBucket = "fotografias";
const maximumPhotographs = 4;
const maximumPhotographSize = 5 * 1024 * 1024;

const allowedPhotographTypes: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};

type AdminClient = ReturnType<typeof createAdminClient>;

type CustomerInput = {
  fullName: string;
  phone: string;
};

type PhysicalConditionInput = {
  hasVisibleDamage: boolean;
  description: string;
};

type SecurityInput = {
  lockType: "none" | "pin" | "password" | "pattern";
  unlockPin: string;
  unlockPassword: string;
  unlockPattern: number[];
  biometricsEnabled: boolean;
  notes: string;
  googleCredentialsEnabled: boolean;
  googleEmail: string;
  googlePassword: string;
  appleCredentialsEnabled: boolean;
  appleEmail: string;
  applePassword: string;
};

type AdvancePaymentInput = {
  amount: number;
  payment_method: "efectivo" | "tarjeta" | "transferencia";
} | null;

export type CreateReceptionResult =
  | {
      status: "success";
      result: CreatedReceptionResult;
    }
  | {
      status: "error";
      message: string;
    };

class ReceptionValidationError extends Error {}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function parseJsonField(formData: FormData, fieldName: string) {
  const rawValue = formData.get(fieldName);

  if (typeof rawValue !== "string") {
    throw new ReceptionValidationError(
      "La información enviada está incompleta.",
    );
  }

  try {
    return JSON.parse(rawValue) as unknown;
  } catch {
    throw new ReceptionValidationError(
      "La información enviada no tiene un formato válido.",
    );
  }
}

function parseSelectedRepairs(
  formData: FormData,
  repairs: LiveQuotationRequestPayload["repairs"],
): LiveQuotationRequestPayload["repairs"] {
  const fieldName = "selectedRepairTypeIds";
  const values = formData.getAll(fieldName);

  // Los formularios abiertos antes de esta actualización aceptaban el lote completo.
  if (values.length === 0) {
    return repairs;
  }

  if (values.length !== 1 || typeof values[0] !== "string" || values[0].length > 10_000) {
    throw new ReceptionValidationError("La selección de reparaciones no es válida.");
  }

  const selectedIds = parseJsonField(formData, fieldName);
  if (!Array.isArray(selectedIds) || selectedIds.length === 0) {
    throw new ReceptionValidationError("Selecciona al menos una reparación para continuar.");
  }

  const allowedIds = new Set(repairs.map((repair) => repair.repairTypeId));
  if (
    selectedIds.length > repairs.length ||
    selectedIds.some((id) => typeof id !== "string" || !allowedIds.has(id)) ||
    new Set(selectedIds).size !== selectedIds.length
  ) {
    throw new ReceptionValidationError("La selección no corresponde con las reparaciones cotizadas.");
  }

  const selected = new Set<string>(selectedIds);
  return repairs.filter((repair) => selected.has(repair.repairTypeId));
}

function getStringField(
  value: Record<string, unknown>,
  fieldName: string,
  maximumLength: number,
  label: string,
) {
  const fieldValue = value[fieldName];

  if (typeof fieldValue !== "string" || fieldValue.length > maximumLength) {
    throw new ReceptionValidationError(`${label} no es válido.`);
  }

  return fieldValue;
}

function getBooleanField(
  value: Record<string, unknown>,
  fieldName: string,
  label: string,
) {
  const fieldValue = value[fieldName];

  if (typeof fieldValue !== "boolean") {
    throw new ReceptionValidationError(`${label} no es válido.`);
  }

  return fieldValue;
}

function parseCustomer(formData: FormData): CustomerInput {
  const value = parseJsonField(formData, "customer");

  if (!isRecord(value)) {
    throw new ReceptionValidationError(
      "La información del cliente no es válida.",
    );
  }

  const fullName = getStringField(
    value,
    "fullName",
    160,
    "El nombre del cliente",
  )
    .trim()
    .replace(/\s+/g, " ");

  const phone = getStringField(
    value,
    "phone",
    20,
    "El teléfono del cliente",
  ).replace(/\D/g, "");

  if (!fullName) {
    throw new ReceptionValidationError(
      "Ingresa el nombre completo del cliente.",
    );
  }

  if (!/^\d{10}$/.test(phone)) {
    throw new ReceptionValidationError(
      "El teléfono del cliente debe contener 10 dígitos.",
    );
  }

  return {
    fullName,
    phone,
  };
}

function parsePhysicalCondition(formData: FormData): PhysicalConditionInput {
  const value = parseJsonField(formData, "physicalCondition");

  if (!isRecord(value)) {
    throw new ReceptionValidationError(
      "El estado físico del equipo no es válido.",
    );
  }

  const hasVisibleDamage = getBooleanField(
    value,
    "hasVisibleDamage",
    "La selección de daños visibles",
  );

  const description = getStringField(
    value,
    "description",
    2_000,
    "La descripción del estado físico",
  ).trim();

  if (hasVisibleDamage && !description) {
    throw new ReceptionValidationError(
      "Describe los daños visibles del equipo.",
    );
  }

  return {
    hasVisibleDamage,
    description,
  };
}

function parseSecurity(formData: FormData): SecurityInput {
  const value = parseJsonField(formData, "security");

  if (!isRecord(value)) {
    throw new ReceptionValidationError(
      "La información de seguridad no es válida.",
    );
  }

  const lockType = value.lockType;

  if (
    lockType !== "none" &&
    lockType !== "pin" &&
    lockType !== "password" &&
    lockType !== "pattern"
  ) {
    throw new ReceptionValidationError("Selecciona un tipo de bloqueo válido.");
  }

  const unlockPin = getStringField(
    value,
    "unlockPin",
    12,
    "El PIN de desbloqueo",
  );

  const unlockPassword = getStringField(
    value,
    "unlockPassword",
    500,
    "La contraseña de desbloqueo",
  );

  if (!Array.isArray(value.unlockPattern)) {
    throw new ReceptionValidationError("El patrón de desbloqueo no es válido.");
  }

  const unlockPattern = value.unlockPattern;

  if (
    unlockPattern.some(
      (node) =>
        typeof node !== "number" ||
        !Number.isInteger(node) ||
        node < 1 ||
        node > 9,
    ) ||
    new Set(unlockPattern).size !== unlockPattern.length
  ) {
    throw new ReceptionValidationError("El patrón de desbloqueo no es válido.");
  }

  const biometricsEnabled = getBooleanField(
    value,
    "biometricsEnabled",
    "La configuración biométrica",
  );

  const notes = getStringField(
    value,
    "notes",
    2_000,
    "Las notas de acceso",
  ).trim();

  const googleCredentialsEnabled = getBooleanField(
    value,
    "googleCredentialsEnabled",
    "La configuración de Google",
  );

  const googleEmail = getStringField(
    value,
    "googleEmail",
    320,
    "El correo de Google",
  ).trim();

  const googlePassword = getStringField(
    value,
    "googlePassword",
    500,
    "La contraseña de Google",
  );

  const appleCredentialsEnabled = getBooleanField(
    value,
    "appleCredentialsEnabled",
    "La configuración de Apple",
  );

  const appleEmail = getStringField(
    value,
    "appleEmail",
    320,
    "El Apple ID",
  ).trim();

  const applePassword = getStringField(
    value,
    "applePassword",
    500,
    "La contraseña de Apple",
  );

  if (lockType === "pin" && !/^\d{4,12}$/.test(unlockPin)) {
    throw new ReceptionValidationError("Ingresa un PIN de desbloqueo válido.");
  }

  if (lockType === "password" && unlockPassword.length === 0) {
    throw new ReceptionValidationError("Ingresa la contraseña de desbloqueo.");
  }

  if (lockType === "pattern" && unlockPattern.length < 4) {
    throw new ReceptionValidationError(
      "El patrón debe contener al menos 4 puntos.",
    );
  }

  if (
    googleCredentialsEnabled &&
    (!googleEmail || !googleEmail.includes("@") || googlePassword.length === 0)
  ) {
    throw new ReceptionValidationError(
      "Completa correctamente las credenciales de Google.",
    );
  }

  if (appleCredentialsEnabled && (!appleEmail || applePassword.length === 0)) {
    throw new ReceptionValidationError(
      "Completa correctamente las credenciales de Apple.",
    );
  }

  return {
    lockType,
    unlockPin,
    unlockPassword,
    unlockPattern,
    biometricsEnabled,
    notes,
    googleCredentialsEnabled,
    googleEmail,
    googlePassword,
    appleCredentialsEnabled,
    appleEmail,
    applePassword,
  };
}

function roundCurrency(value: number) {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

function parseAdvancePayment(
  formData: FormData,
  quotationTotal: number,
): AdvancePaymentInput {
  const value = parseJsonField(formData, "advancePayment");

  if (!isRecord(value)) {
    throw new ReceptionValidationError(
      "La información del anticipo no es válida.",
    );
  }

  const enabled = getBooleanField(
    value,
    "enabled",
    "La selección del anticipo",
  );

  if (!enabled) {
    throw new ReceptionValidationError("Registra el anticipo obligatorio para continuar.");
  }

  const rawAmount = value.amount;

  if (typeof rawAmount !== "string" && typeof rawAmount !== "number") {
    throw new ReceptionValidationError("El monto del anticipo no es válido.");
  }

  const amount = roundCurrency(Number(rawAmount));
  const minimumAdvance = Math.ceil(Math.round(quotationTotal * 100) / 2) / 100;

  if (!Number.isFinite(amount) || amount <= 0) {
    throw new ReceptionValidationError("El monto del anticipo no es válido.");
  }

  if (amount < minimumAdvance) {
    throw new ReceptionValidationError(
      `El anticipo mínimo es de $${minimumAdvance.toFixed(2)}.`,
    );
  }

  if (amount > quotationTotal) {
    throw new ReceptionValidationError(
      "El anticipo no puede superar el total de la cotización.",
    );
  }

  const method = value.method;

  if (
    method !== "efectivo" &&
    method !== "tarjeta" &&
    method !== "transferencia"
  ) {
    throw new ReceptionValidationError("Selecciona un método de pago válido.");
  }

  return {
    amount,
    payment_method: method,
  };
}

function parsePhotographs(formData: FormData) {
  const photographValues = formData.getAll("photos");

  if (photographValues.length > maximumPhotographs) {
    throw new ReceptionValidationError(
      "Solo puedes agregar hasta 4 fotografías.",
    );
  }

  return photographValues.map((value) => {
    if (!(value instanceof File)) {
      throw new ReceptionValidationError(
        "Una de las fotografías no es válida.",
      );
    }

    if (value.size <= 0 || value.size > maximumPhotographSize) {
      throw new ReceptionValidationError(
        "Cada fotografía debe pesar como máximo 5 MB.",
      );
    }

    const extension = allowedPhotographTypes[value.type];

    if (!extension) {
      throw new ReceptionValidationError(
        "Solo se permiten fotografías JPG, PNG o WebP.",
      );
    }

    return {
      file: value,
      extension,
    };
  });
}

function parseCreatedReceptionResult(
  value: unknown,
): CreatedReceptionResult | null {
  if (
    !isRecord(value) ||
    typeof value.folioId !== "string" ||
    typeof value.folio !== "string" ||
    !Array.isArray(value.repairs)
  ) {
    return null;
  }

  const repairs: CreatedReceptionResult["repairs"] = [];

  for (const repair of value.repairs) {
    if (
      !isRecord(repair) ||
      typeof repair.repairId !== "string" ||
      typeof repair.subfolio !== "string" ||
      typeof repair.repairTypeName !== "string"
    ) {
      return null;
    }

    repairs.push({
      repairId: repair.repairId,
      subfolio: repair.subfolio,
      repairTypeName: repair.repairTypeName,
    });
  }

  return {
    folioId: value.folioId,
    folio: value.folio,
    repairs,
  };
}

async function getExistingReception(
  supabase: AdminClient,
  folioId: string,
  branchId: string,
  expectedAi: boolean,
  expectedRepairTypeIds: readonly string[],
  economic: {
    p_modelo: string;
    p_items: import("@/types/database.types").Json;
    p_pago: AdvancePaymentInput;
  },
): Promise<CreatedReceptionResult | null> {
  const { data: folio, error: folioError } = await supabase
    .from("folios")
    .select("id, folio, sucursal_id")
    .eq("id", folioId)
    .maybeSingle();

  if (folioError) {
    throw folioError;
  }

  if (!folio) {
    return null;
  }

  if (folio.sucursal_id !== branchId) {
    throw new Error("El identificador ya pertenece a otra sucursal.");
  }

  const check = await supabase.rpc("coincide_recepcion_v1", {
    p_id: folioId,
    p_sucursal: branchId,
    p_ia: expectedAi,
    ...economic,
  });
  if (check.error) throw check.error;
  if (!check.data)
    throw new ReceptionValidationError(
      "Ya existe una recepción con datos diferentes. Consulta el folio guardado.",
    );
  const { data: repairs, error: repairsError } = await supabase
    .from("reparaciones")
    .select("id, subfolio, tipo_reparacion_id")
    .eq("folio_id", folioId)
    .order("subfolio", {
      ascending: true,
    });

  if (repairsError) {
    throw repairsError;
  }

  const repairRows = repairs ?? [];
  if (repairRows.length === 0) {
    throw new Error("La recepción existente no contiene reparaciones.");
  }
  const expectedIds = new Set(expectedRepairTypeIds);
  if (
    repairRows.length !== expectedIds.size ||
    repairRows.some((repair) => !expectedIds.has(repair.tipo_reparacion_id))
  ) {
    throw new ReceptionValidationError(
      "Este folio ya fue registrado con otra selección de reparaciones. Consulta la recepción guardada.",
    );
  }
  const { data: estimates, error: estimatesError } = await supabase
    .from("estimaciones_ia")
    .select("reparacion_id")
    .in(
      "reparacion_id",
      repairRows.map((repair) => repair.id),
    );
  if (estimatesError) throw estimatesError;
  if (
    expectedAi ? estimates?.length !== repairRows.length : (estimates?.length ?? 0) !== 0
  ) {
    throw new ReceptionValidationError(
      "Este folio ya fue registrado con un origen de cotización diferente. Consulta la recepción guardada.",
    );
  }

  const repairTypeIds = [
    ...new Set(repairRows.map((repair) => repair.tipo_reparacion_id)),
  ];

  const repairTypeNames = new Map<string, string>();

  if (repairTypeIds.length > 0) {
    const { data: repairTypes, error: repairTypesError } = await supabase
      .from("tipos_reparacion")
      .select("id, nombre")
      .in("id", repairTypeIds);

    if (repairTypesError) {
      throw repairTypesError;
    }

    for (const repairType of repairTypes ?? []) {
      repairTypeNames.set(repairType.id, repairType.nombre);
    }
  }

  return {
    folioId: folio.id,
    folio: folio.folio,
    repairs: repairRows.map((repair) => ({
      repairId: repair.id,
      subfolio: repair.subfolio,
      repairTypeName: repairTypeNames.get(repair.tipo_reparacion_id) ?? "Reparación",
    })),
  };
}

async function removeUploadedPhotographs(
  supabase: AdminClient,
  paths: string[],
) {
  if (paths.length === 0) {
    return;
  }

  const { error } = await supabase.storage
    .from(photographsBucket)
    .remove(paths);

  if (error) {
    console.error("No fue posible limpiar fotografías huérfanas:", error);
  }
}

export async function createReception(
  formData: FormData,
): Promise<CreateReceptionResult> {
  let supabase: AdminClient | null = null;
  const uploadedPhotographPaths: string[] = [];
  let rpcMayHaveCommitted = false;

  try {
    const branch = await getEmployeeSessionBranch();

    if (!branch) {
      return {
        status: "error",
        message:
          "La sesión de la sucursal ya no es válida. Vuelve a iniciar sesión.",
      };
    }

    const requestToken = formData.get("requestToken");

    const responseToken = formData.get("responseToken");

    if (typeof requestToken !== "string" || typeof responseToken !== "string") {
      throw new ReceptionValidationError("La cotización no es válida.");
    }

    const request = verifyReceptionRequestToken(requestToken);
    if (!request || request.branchId !== branch.id) {
      throw new ReceptionValidationError("La recepción ya no es válida o expiró. Solicita una nueva cotización.");
    }
    const technical = verifyReceptionTechnicalQuotation(requestToken, responseToken);
    const ai = technical ? null : verifyAiReceptionQuotationToken(responseToken, requestToken);
    if (!technical && !ai) {
      throw new ReceptionValidationError("La cotización no corresponde con esta recepción o expiró.");
    }
    const selectedRepairs = parseSelectedRepairs(formData, request.repairs);
    const selectedRepairTypeIds = selectedRepairs.map((repair) => repair.repairTypeId);
    const selectedIds = new Set(selectedRepairTypeIds);
    const quotationTotal = technical
      ? technical.response.items
          .filter((item) => selectedIds.has(item.repairTypeId))
          .reduce(
            (total, item) =>
              total + technical.response.prices[item.repairTypeId].price! * 100,
            0,
          ) / 100
      : ai!.estimate.items
          .filter((item) => selectedIds.has(item.repairTypeId))
          .reduce((total, item) => total + Math.round(item.maximumAmount * 100), 0) / 100;

    const customer = parseCustomer(formData);

    const physicalCondition = parsePhysicalCondition(formData);

    const security = parseSecurity(formData);

    const advancePayment = parseAdvancePayment(formData, quotationTotal);

    const photographs = parsePhotographs(formData);

    const employeeNip = String(formData.get("employeeNip") ?? "").trim();

    if (!isValidAccessCode(employeeNip)) {
      throw new ReceptionValidationError(
        "El NIP del empleado debe contener exactamente 4 dígitos.",
      );
    }

    supabase = createAdminClient();

    const employeeNipHash = hashAccessCode(employeeNip, "employee");

    const { data: employee, error: employeeError } = await supabase
      .from("empleados")
      .select("id, activo")
      .eq("nip_hash", employeeNipHash)
      .eq("activo", true)
      .maybeSingle();

    if (employeeError) {
      throw employeeError;
    }

    if (!employee) {
      throw new ReceptionValidationError(
        "El NIP no corresponde con un empleado activo.",
      );
    }

    const repairRows = selectedRepairs.map((repair) => {
      const quoted = technical?.response.items.find(
        (item) => item.repairTypeId === repair.repairTypeId,
      );
      const estimated = ai?.estimate.items.find(
        (item) => item.repairTypeId === repair.repairTypeId,
      );
      return {
        snapshot: (technical?.response.prices ?? ai!.estimate.prices)[repair.repairTypeId]
          .snapshot,
        price: technical?.response.prices[repair.repairTypeId].price ?? null,
        repair_type_id: repair.repairTypeId,
        problem_description: repair.problemDescription,
        ...(quoted
          ? { parts_amount: quoted.partsAmount, labor_amount: quoted.laborAmount }
          : {
              minimum_amount: estimated!.minimumAmount,
              maximum_amount: estimated!.maximumAmount,
              confidence: estimated!.confidence,
            }),
      };
    });

    if (!request.equipment.catalogModelId)
      throw new ReceptionValidationError("Selecciona el modelo del catálogo.");
    const economic = {
      p_modelo: request.equipment.catalogModelId,
      p_items: repairRows,
      p_pago: advancePayment,
    };
    const existingReception = await getExistingReception(
      supabase,
      request.requestId,
      branch.id,
      ai !== null,
      selectedRepairTypeIds,
      economic,
    );

    if (existingReception) {
      return {
        status: "success",
        result: existingReception,
      };
    }

    const encryptedSecurity = {
      device_pin:
        security.lockType === "pin"
          ? encryptSensitiveValue(security.unlockPin)
          : null,

      device_password:
        security.lockType === "password"
          ? encryptSensitiveValue(security.unlockPassword)
          : null,

      unlock_pattern:
        security.lockType === "pattern"
          ? encryptSensitiveValue(JSON.stringify(security.unlockPattern))
          : null,

      uses_biometrics: security.biometricsEnabled,

      access_notes: encryptSensitiveValue(security.notes),

      google_email: security.googleCredentialsEnabled
        ? encryptSensitiveValue(security.googleEmail)
        : null,

      google_password: security.googleCredentialsEnabled
        ? encryptSensitiveValue(security.googlePassword)
        : null,

      apple_id: security.appleCredentialsEnabled
        ? encryptSensitiveValue(security.appleEmail)
        : null,

      apple_password: security.appleCredentialsEnabled
        ? encryptSensitiveValue(security.applePassword)
        : null,
    };

    const photographRows: Array<{
      storage_path: string;
      order: number;
    }> = [];

    for (let index = 0; index < photographs.length; index += 1) {
      const photograph = photographs[index];

      const storagePath = [
        "recepciones",
        branch.id,
        request.requestId,
        `${randomUUID()}.${photograph.extension}`,
      ].join("/");

      const fileBuffer = await photograph.file.arrayBuffer();

      const { error: uploadError } = await supabase.storage
        .from(photographsBucket)
        .upload(storagePath, fileBuffer, {
          contentType: photograph.file.type,
          cacheControl: "3600",
          upsert: false,
        });

      if (uploadError) {
        throw uploadError;
      }

      uploadedPhotographPaths.push(storagePath);

      photographRows.push({
        storage_path: storagePath,
        order: index + 1,
      });
    }

    const sharedArgs = {
      p_folio_id: request.requestId,
      p_sucursal_id: branch.id,
      p_empleado_id: employee.id,

      p_cliente: {
        full_name: customer.fullName,
        phone: customer.phone,
      },

      p_equipo: {
        catalog_model_id: request.equipment.catalogModelId ?? null,
        brand: request.equipment.brand,
        model: request.equipment.model,
        model_number: request.equipment.modelNumber,
        capacity: request.equipment.capacity,
        color: request.equipment.color,
        imei: request.equipment.imei,
        serial_number: request.equipment.serialNumber,
        general_description: request.equipment.generalDescription,
      },

      p_reparaciones: repairRows,

      p_estado_fisico: {
        has_visible_damage: physicalCondition.hasVisibleDamage,
        description: physicalCondition.description,
      },

      p_seguridad: encryptedSecurity,
      p_fotografias: photographRows,
      p_anticipo: advancePayment,
    };
    rpcMayHaveCommitted = true;
    const { data, error } = technical
      ? await supabase.rpc("crear_recepcion_v1", {
          ...sharedArgs, p_tecnico_id: technical.response.technicianId,
          p_cotizado_en: technical.response.quotedAt,
        })
      : await supabase.rpc("crear_recepcion_ia_v1", {
          ...sharedArgs, p_estimado_en: ai!.estimate.quotedAt,
        });

    if (error) {
      // Un error de transporte puede llegar después del commit. Primero se
      // recupera el folio; sus fotografías deben conservarse en ese caso.
      const persisted = await getExistingReception(
        supabase,
        request.requestId,
        branch.id,
        ai !== null,
        selectedRepairTypeIds,
        economic,
      );
      if (persisted) return { status: "success", result: persisted };
      const confirmedRollback = /^(?:P0001|22[A-Z0-9]{3}|23[A-Z0-9]{3}|42[A-Z0-9]{3})$/.test(error.code);
      if (confirmedRollback) {
        rpcMayHaveCommitted = false;
        await removeUploadedPhotographs(supabase, uploadedPhotographPaths);
      }

      console.error("Error al registrar recepción:", error);

      return {
        status: "error",
        message: confirmedRollback
          ? "No fue posible registrar la recepción. Inténtalo nuevamente."
          : "No fue posible confirmar el resultado. Reintenta esta misma recepción para recuperar el folio si quedó guardado.",
      };
    }

    const result = parseCreatedReceptionResult(data);

    if (!result) {
      /*
       * No se eliminan las fotos en este punto:
       * la transacción pudo completarse y la base ya
       * puede estar haciendo referencia a sus rutas.
       */
      console.error(
        "La recepción fue creada, pero la respuesta del RPC no es válida:",
        data,
      );
    }

    // El RPC también puede devolver un folio creado por un envío simultáneo.
    // Se confirma la selección persistida antes de anunciar éxito o imprimirla.
    const persistedReception = await getExistingReception(
      supabase,
      request.requestId,
      branch.id,
      ai !== null,
      selectedRepairTypeIds,
      economic,
    );

    if (!persistedReception) {
      return {
        status: "error",
        message:
          "La recepción fue procesada, pero no fue posible confirmar el resultado.",
      };
    }

    try {
      revalidatePath("/empleado");
      revalidatePath("/admin/equipos");
      if (ai) revalidatePath("/tecnico/cotizaciones");
    } catch {
      console.error("La recepción se guardó, pero no fue posible actualizar las vistas.");
    }

    return {
      status: "success",
      result: persistedReception,
    };
  } catch (error) {
    if (supabase && uploadedPhotographPaths.length > 0 && !rpcMayHaveCommitted) {
      await removeUploadedPhotographs(supabase, uploadedPhotographPaths);
    }

    if (error instanceof ReceptionValidationError) {
      return {
        status: "error",
        message: error.message,
      };
    }

    console.error("Error interno al crear recepción:", error);

    return {
      status: "error",
      message: "No fue posible registrar la recepción. Inténtalo nuevamente.",
    };
  }
}
