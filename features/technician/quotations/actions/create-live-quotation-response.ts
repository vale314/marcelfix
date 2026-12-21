"use server";
import { freezePrices } from "@/features/quotations/server/commercial-prices";

import { getWorkshopSession } from "@/features/technician/auth/queries/get-workshop-session";
import {
  LIVE_QUOTATION_PROTOCOL_VERSION,
  type LiveQuotationRequestPayload,
  type LiveQuotationResponseItem,
  type LiveQuotationResponseMessage,
  type LiveQuotationResponsePayload,
} from "@/features/quotations/lib/live-quotation-protocol";
import { hashAccessCode, isValidAccessCode } from "@/lib/security/access-code";
import {
  createLiveQuotationResponseToken,
  getLiveQuotationTokenDigest,
  verifyLiveQuotationRequestToken,
} from "@/lib/security/live-quotation-token";
import { createAdminClient } from "@/lib/supabase/admin";

export type CreateLiveQuotationResponseInput = {
  requestToken: string;
  technicianNip: string;
  items: LiveQuotationResponseItem[];
};

export type CreateLiveQuotationResponseResult =
  | {
      status: "success";
      data: {
        response: LiveQuotationResponsePayload;
        broadcastMessage: LiveQuotationResponseMessage;
      };
    }
  | {
      status: "error";
      code:
        | "unauthorized"
        | "invalid_request"
        | "invalid_nip"
        | "invalid_quotation"
        | "internal_error";
      message: string;
    };

export async function createLiveQuotationResponse(
  input: CreateLiveQuotationResponseInput,
): Promise<CreateLiveQuotationResponseResult> {
  if (
    !input ||
    typeof input !== "object" ||
    Array.isArray(input) ||
    typeof input.requestToken !== "string" ||
    input.requestToken.length === 0 ||
    input.requestToken.length > 200_000
  ) {
    return {
      status: "error",
      code: "invalid_request",
      message: "La solicitud de cotización no es válida.",
    };
  }

  try {
    const session = await getWorkshopSession();

    if (!session) {
      return {
        status: "error",
        code: "unauthorized",
        message:
          "La sesión del taller ya no es válida. Vuelve a iniciar sesión.",
      };
    }

    const request = verifyLiveQuotationRequestToken(input.requestToken);

    if (!request) {
      return {
        status: "error",
        code: "invalid_request",
        message: "La solicitud de cotización ya no es válida o expiró.",
      };
    }

    const nip =
      typeof input.technicianNip === "string" ? input.technicianNip.trim() : "";

    if (!isValidAccessCode(nip)) {
      return {
        status: "error",
        code: "invalid_nip",
        message: "Ingresa tu NIP de técnico de 4 dígitos.",
      };
    }

    const items = parseResponseItems(input.items, request);

    if (!items) {
      return {
        status: "error",
        code: "invalid_quotation",
        message:
          "Cotiza todas las reparaciones con importes válidos. El total de cada reparación debe ser mayor que cero.",
      };
    }

    const nipHash = hashAccessCode(nip, "technician");
    const supabase = createAdminClient();

    const { data: technician, error: technicianError } = await supabase
      .from("tecnicos")
      .select("id, nombre_completo")
      .eq("nip_hash", nipHash)
      .eq("activo", true)
      .maybeSingle();

    if (technicianError) {
      console.error(
        "Error al validar técnico para cotización:",
        technicianError,
      );

      return {
        status: "error",
        code: "internal_error",
        message: "No fue posible validar al técnico. Inténtalo nuevamente.",
      };
    }

    if (!technician) {
      return {
        status: "error",
        code: "invalid_nip",
        message: "El NIP no corresponde a un técnico activo.",
      };
    }

    const prices = await freezePrices(request, items);
    const now = Date.now();

    if (request.expiresAt <= now) {
      return {
        status: "error",
        code: "invalid_request",
        message: "La solicitud expiró antes de completar la cotización.",
      };
    }

    const response: LiveQuotationResponsePayload = {
      version: LIVE_QUOTATION_PROTOCOL_VERSION,
      requestId: request.requestId,
      branchId: request.branchId,
      requestTokenDigest: getLiveQuotationTokenDigest(input.requestToken),
      technicianId: technician.id,
      technicianName: technician.nombre_completo,
      items,
      quotedAt: new Date(now).toISOString(),
      expiresAt: request.expiresAt,
    };

    const token = createLiveQuotationResponseToken({ ...response, prices });

    return {
      status: "success",
      data: {
        response,
        broadcastMessage: { token },
      },
    };
  } catch (error) {
    console.error("Error al crear respuesta de cotización:", error);

    return {
      status: "error",
      code: "internal_error",
      message: "No fue posible preparar la cotización. Inténtalo nuevamente.",
    };
  }
}

function parseResponseItems(
  value: unknown,
  request: LiveQuotationRequestPayload,
): LiveQuotationResponseItem[] | null {
  if (!Array.isArray(value) || value.length !== request.repairs.length) {
    return null;
  }

  const requestedIds = new Set(
    request.repairs.map((repair) => repair.repairTypeId),
  );

  const quotedIds = new Set<string>();
  const items: LiveQuotationResponseItem[] = [];

  for (const rawItem of value) {
    if (!rawItem || typeof rawItem !== "object" || Array.isArray(rawItem)) {
      return null;
    }

    const repairTypeId = Reflect.get(rawItem, "repairTypeId");
    const partsAmount = Reflect.get(rawItem, "partsAmount");
    const laborAmount = Reflect.get(rawItem, "laborAmount");

    if (
      typeof repairTypeId !== "string" ||
      !requestedIds.has(repairTypeId) ||
      quotedIds.has(repairTypeId) ||
      !isCurrencyAmount(partsAmount) ||
      !isCurrencyAmount(laborAmount)
    ) {
      return null;
    }

    const partsInCents = Math.round(partsAmount * 100);
    const laborInCents = Math.round(laborAmount * 100);

    if (partsInCents + laborInCents <= 0) {
      return null;
    }

    quotedIds.add(repairTypeId);

    items.push({
      repairTypeId,
      partsAmount: partsInCents / 100,
      laborAmount: laborInCents / 100,
    });
  }

  return items;
}

function isCurrencyAmount(value: unknown): value is number {
  if (
    typeof value !== "number" ||
    !Number.isFinite(value) ||
    value < 0 ||
    value > 9_999_999_999.99
  ) {
    return false;
  }

  const amountInCents = value * 100;

  return Math.abs(amountInCents - Math.round(amountInCents)) < 0.000001;
}
