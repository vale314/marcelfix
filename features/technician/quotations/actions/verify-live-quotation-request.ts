"use server";

import type { LiveQuotationRequestPayload } from "@/features/quotations/lib/live-quotation-protocol";
import { getWorkshopSession } from "@/features/technician/auth/queries/get-workshop-session";
import {
  getLiveQuotationTokenDigest,
  verifyLiveQuotationRequestToken,
} from "@/lib/security/live-quotation-token";

export type VerifyLiveQuotationRequestResult =
  | {
      status: "success";
      request: LiveQuotationRequestPayload;
      requestTokenDigest: string;
    }
  | {
      status: "error";
      code: "invalid_request" | "unauthorized" | "internal_error";
      message: string;
    };

export async function verifyLiveQuotationRequest(
  requestToken: string,
): Promise<VerifyLiveQuotationRequestResult> {
  if (typeof requestToken !== "string" || requestToken.length === 0) {
    return {
      status: "error",
      code: "invalid_request",
      message: "La solicitud de cotización no contiene un token válido.",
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

    const request = verifyLiveQuotationRequestToken(requestToken);

    if (!request) {
      return {
        status: "error",
        code: "invalid_request",
        message: "La solicitud de cotización no es válida o ya expiró.",
      };
    }

    return {
      status: "success",
      request,
      requestTokenDigest: getLiveQuotationTokenDigest(requestToken),
    };
  } catch (error) {
    console.error(
      "Error al validar solicitud de cotización del taller:",
      error,
    );

    return {
      status: "error",
      code: "internal_error",
      message:
        "No fue posible validar la solicitud de cotización. Inténtalo nuevamente.",
    };
  }
}
