"use server";

import { randomUUID } from "node:crypto";

import { getEmployeeSessionBranch } from "@/features/employee/auth/queries/get-employee-session-branch";
import {
  LIVE_QUOTATION_PROTOCOL_VERSION,
  type LiveQuotationEquipment,
  type LiveQuotationRepair,
  type LiveQuotationRequestMessage,
  type LiveQuotationRequestPayload,
} from "@/features/quotations/lib/live-quotation-protocol";
import { isCatalogId } from "@/features/equipment-catalog/lib/equipment-catalog";
import { getCatalogEquipment } from "@/features/equipment-catalog/queries/get-catalog-equipment";
import { createLiveQuotationRequestToken } from "@/lib/security/live-quotation-token";
import { createAdminClient } from "@/lib/supabase/admin";

export type CreateLiveQuotationRequestInput = {
  equipment: LiveQuotationEquipment;
  repairs: Array<{
    repairTypeId: string;
    problemDescription: string;
  }>;
};

export type CreateLiveQuotationRequestResult =
  | {
      status: "success";
      data: {
        request: LiveQuotationRequestPayload;
        broadcastMessage: LiveQuotationRequestMessage;
      };
    }
  | {
      status: "error";
      message: string;
    };

const requestDurationMilliseconds = 5 * 60 * 1_000;

const uuidPattern =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export async function createLiveQuotationRequest(
  input: CreateLiveQuotationRequestInput,
): Promise<CreateLiveQuotationRequestResult> {
  const parsedInput = parseRequestInput(input);

  if (!parsedInput) {
    return {
      status: "error",
      message:
        "Revisa la información del equipo y las reparaciones seleccionadas.",
    };
  }

  try {
    const branch = await getEmployeeSessionBranch();

    if (!branch) {
      return {
        status: "error",
        message:
          "La sesión de la sucursal ya no es válida. Vuelve a iniciar sesión.",
      };
    }

    const supabase = createAdminClient();
    const gate = await supabase.rpc("motor_ganancias_activo_v1", {});
    if (gate.error || !gate.data)
      return {
        status: "error",
        message: "Las cotizaciones aún no están habilitadas. Consulta al administrador.",
      };
    const catalogEquipment = await getCatalogEquipment(supabase, parsedInput.equipment.catalogModelId);
    if (catalogEquipment.status === "error") {
      return { status: "error", message: "No fue posible validar el modelo del catálogo. Inténtalo nuevamente." };
    }
    if (catalogEquipment.status === "not_found") {
      return { status: "error", message: "El modelo ya no está disponible. Selecciona un modelo del catálogo para continuar." };
    }
    if (parsedInput.equipment.brand !== catalogEquipment.brand.name ||
      parsedInput.equipment.model !== catalogEquipment.model.name) {
      return { status: "error", message: "La marca o el modelo cambió. Selecciona nuevamente el equipo del catálogo." };
    }

    const repairTypeIds = parsedInput.repairs.map(
      (repair) => repair.repairTypeId,
    );

    const { data: repairTypes, error: repairTypesError } = await supabase
      .from("tipos_reparacion")
      .select("id, nombre, categoria_reparacion_id")
      .in("id", repairTypeIds);

    if (repairTypesError) {
      console.error(
        "Error al consultar tipos de reparación:",
        repairTypesError,
      );

      return {
        status: "error",
        message: "No fue posible validar las reparaciones seleccionadas.",
      };
    }

    if (!repairTypes || repairTypes.length !== repairTypeIds.length) {
      return {
        status: "error",
        message:
          "Una o más reparaciones seleccionadas ya no están disponibles.",
      };
    }

    const categoryIds = [
      ...new Set(
        repairTypes.map((repairType) => repairType.categoria_reparacion_id),
      ),
    ];

    const { data: categories, error: categoriesError } = await supabase
      .from("categorias_reparacion")
      .select("id, nombre")
      .in("id", categoryIds);

    if (categoriesError) {
      console.error(
        "Error al consultar categorías de reparación:",
        categoriesError,
      );

      return {
        status: "error",
        message: "No fue posible validar las categorías de reparación.",
      };
    }

    if (!categories || categories.length !== categoryIds.length) {
      return {
        status: "error",
        message: "Una o más categorías de reparación ya no están disponibles.",
      };
    }

    const repairTypeById = new Map(
      repairTypes.map((repairType) => [repairType.id, repairType]),
    );

    const categoryById = new Map(
      categories.map((category) => [category.id, category.nombre]),
    );

    const repairs: LiveQuotationRepair[] = parsedInput.repairs.map((repair) => {
      const repairType = repairTypeById.get(repair.repairTypeId);

      if (!repairType) {
        throw new Error("No se encontró un tipo de reparación.");
      }

      const categoryName = categoryById.get(repairType.categoria_reparacion_id);

      if (!categoryName) {
        throw new Error("No se encontró la categoría de una reparación.");
      }

      return {
        repairTypeId: repairType.id,
        categoryName,
        repairTypeName: repairType.nombre,
        problemDescription: repair.problemDescription,
      };
    });

    const now = new Date();

    const request: LiveQuotationRequestPayload = {
      version: LIVE_QUOTATION_PROTOCOL_VERSION,
      requestId: randomUUID(),
      branchId: branch.id,
      branchName: branch.name,
      equipment: parsedInput.equipment,
      repairs,
      createdAt: now.toISOString(),
      expiresAt: now.getTime() + requestDurationMilliseconds,
    };

    const token = createLiveQuotationRequestToken(request);

    return {
      status: "success",
      data: {
        request,
        broadcastMessage: {
          token,
        },
      },
    };
  } catch (error) {
    console.error("Error al crear solicitud de cotización:", error);

    return {
      status: "error",
      message:
        "No fue posible preparar la solicitud de cotización. Inténtalo nuevamente.",
    };
  }
}

type SelectedCatalogEquipment = LiveQuotationEquipment & { catalogModelId: string };

type ParsedRequestInput = {
  equipment: SelectedCatalogEquipment;
  repairs: Array<{
    repairTypeId: string;
    problemDescription: string;
  }>;
};

function parseRequestInput(value: unknown): ParsedRequestInput | null {
  if (!isRecord(value)) {
    return null;
  }

  const equipment = parseEquipment(value.equipment);
  const repairs = parseRepairs(value.repairs);

  if (!equipment || !repairs) {
    return null;
  }

  return {
    equipment,
    repairs,
  };
}

function parseEquipment(value: unknown): SelectedCatalogEquipment | null {
  if (!isRecord(value)) {
    return null;
  }

  const catalogModelId = value.catalogModelId;
  const brand = normalizeSingleLine(value.brand);
  const model = normalizeSingleLine(value.model);
  const modelNumber = normalizeOptionalSingleLine(value.modelNumber);

  const capacity = normalizeOptionalSingleLine(value.capacity);

  const color = normalizeOptionalSingleLine(value.color);
  const serialNumber = normalizeOptionalSingleLine(value.serialNumber);

  const generalDescription =
    typeof value.generalDescription === "string"
      ? value.generalDescription.trim()
      : "";

  const imei = typeof value.imei === "string" ? value.imei.trim() : "";

  if (
    !isCatalogId(catalogModelId) ||
    !brand ||
    brand.length > 120 ||
    !model ||
    model.length > 120 ||
    modelNumber === null ||
    modelNumber.length > 120 ||
    capacity === null ||
    capacity.length > 80 ||
    color === null ||
    color.length > 80 ||
    serialNumber === null ||
    serialNumber.length > 150 ||
    (imei !== "" && !/^\d{15}$/.test(imei)) ||
    !generalDescription ||
    generalDescription.length > 1_000
  ) {
    return null;
  }

  return {
    catalogModelId,
    brand,
    model,
    modelNumber,
    capacity,
    color,
    imei,
    serialNumber,
    generalDescription,
  };
}

function parseRepairs(value: unknown): ParsedRequestInput["repairs"] | null {
  if (!Array.isArray(value) || value.length === 0 || value.length > 40) {
    return null;
  }

  const repairs: ParsedRequestInput["repairs"] = [];

  for (const item of value) {
    if (!isRecord(item)) {
      return null;
    }

    const repairTypeId =
      typeof item.repairTypeId === "string" ? item.repairTypeId.trim() : "";

    const problemDescription =
      typeof item.problemDescription === "string"
        ? item.problemDescription.trim()
        : "";

    if (
      !uuidPattern.test(repairTypeId) ||
      !problemDescription ||
      problemDescription.length > 1_000
    ) {
      return null;
    }

    repairs.push({
      repairTypeId,
      problemDescription,
    });
  }

  const uniqueRepairTypeIds = new Set(
    repairs.map((repair) => repair.repairTypeId),
  );

  if (uniqueRepairTypeIds.size !== repairs.length) {
    return null;
  }

  return repairs;
}

function normalizeSingleLine(value: unknown) {
  if (typeof value !== "string") {
    return "";
  }

  return value.trim().replace(/\s+/g, " ");
}

function normalizeOptionalSingleLine(value: unknown) {
  if (typeof value !== "string") {
    return null;
  }

  return value.trim().replace(/\s+/g, " ");
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
