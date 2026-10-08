"use server";

import { getEmployeeSessionBranch } from "@/features/employee/auth/queries/get-employee-session-branch";
import {
  LIVE_QUOTATION_PROTOCOL_VERSION,
  type LiveQuotationClosureMessage,
  type LiveQuotationClosureReason,
  type LiveQuotationClosurePayload,
} from "@/features/quotations/lib/live-quotation-protocol";
import {
  createLiveQuotationClosureToken,
  getLiveQuotationTokenDigest,
  verifyLiveQuotationRequestToken,
  verifyLiveQuotationResponseToken,
} from "@/lib/security/live-quotation-token";

type CreateLiveQuotationClosureInput = {
  requestToken: string;
  responseToken?: string | null;
  reason: LiveQuotationClosureReason;
};

export type CreateLiveQuotationClosureResult =
  | {
      status: "success";
      broadcastMessage: LiveQuotationClosureMessage;
    }
  | {
      status: "error";
      message: string;
    };

const closureDurationMilliseconds = 5 * 60 * 1_000;

export async function createLiveQuotationClosure(
  input: CreateLiveQuotationClosureInput,
): Promise<CreateLiveQuotationClosureResult> {
  if (
    !input ||
    typeof input.requestToken !== "string" ||
    !isClosureReason(input.reason)
  ) {
    return {
      status: "error",
      message: "No fue posible cerrar la solicitud de cotización.",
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

    const request = verifyLiveQuotationRequestToken(input.requestToken);

    if (!request || request.branchId !== branch.id) {
      return {
        status: "error",
        message: "La solicitud ya no es válida o expiró.",
      };
    }

    if (input.reason === "accepted" || input.reason === "customer_rejected") {
      if (typeof input.responseToken !== "string") {
        return {
          status: "error",
          message: "No se encontró la respuesta del técnico.",
        };
      }

      const response = verifyLiveQuotationResponseToken(input.responseToken);

      if (
        !response ||
        response.requestId !== request.requestId ||
        response.branchId !== request.branchId ||
        response.requestTokenDigest !==
          getLiveQuotationTokenDigest(input.requestToken)
      ) {
        return {
          status: "error",
          message:
            "La respuesta del técnico no corresponde con esta solicitud.",
        };
      }
    }

    const now = new Date();

    const closure: LiveQuotationClosurePayload = {
      version: LIVE_QUOTATION_PROTOCOL_VERSION,
      requestId: request.requestId,
      branchId: branch.id,
      requestTokenDigest: getLiveQuotationTokenDigest(input.requestToken),
      reason: input.reason,
      closedAt: now.toISOString(),
      expiresAt: now.getTime() + closureDurationMilliseconds,
    };

    return {
      status: "success",
      broadcastMessage: {
        token: createLiveQuotationClosureToken(closure),
      },
    };
  } catch (error) {
    console.error("Error al cerrar solicitud de cotización:", error);

    return {
      status: "error",
      message: "No fue posible cerrar la solicitud de cotización.",
    };
  }
}

function isClosureReason(value: unknown): value is LiveQuotationClosureReason {
  return (
    value === "cancelled" ||
    value === "customer_rejected" ||
    value === "accepted"
  );
}
