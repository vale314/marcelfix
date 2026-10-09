"use server";

import type { LiveQuotationClosurePayload } from "@/features/quotations/lib/live-quotation-protocol";
import { getWorkshopSession } from "@/features/technician/auth/queries/get-workshop-session";
import { verifyLiveQuotationClosureToken } from "@/lib/security/live-quotation-token";

export type VerifyLiveQuotationClosureResult =
  | {
      status: "success";
      closure: LiveQuotationClosurePayload;
    }
  | {
      status: "error";
      code: "invalid_closure" | "unauthorized" | "internal_error";
      message: string;
    };

export async function verifyLiveQuotationClosure(
  closureToken: string,
): Promise<VerifyLiveQuotationClosureResult> {
  if (typeof closureToken !== "string" || closureToken.length === 0) {
    return {
      status: "error",
      code: "invalid_closure",
      message: "El cierre de cotización no contiene un token válido.",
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

    const closure = verifyLiveQuotationClosureToken(closureToken);

    if (!closure) {
      return {
        status: "error",
        code: "invalid_closure",
        message: "El cierre de cotización no es válido o ya expiró.",
      };
    }

    return {
      status: "success",
      closure,
    };
  } catch (error) {
    console.error("Error al validar cierre de cotización del taller:", error);

    return {
      status: "error",
      code: "internal_error",
      message:
        "No fue posible validar el cierre de cotización. Inténtalo nuevamente.",
    };
  }
}
