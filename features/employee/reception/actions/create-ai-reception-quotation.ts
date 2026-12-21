"use server";
import { freezePrices } from "@/features/quotations/server/commercial-prices";

import { getEmployeeSessionBranch } from "@/features/employee/auth/queries/get-employee-session-branch";
import type { ReceptionQuotation } from "@/features/quotations/lib/reception-quotation";
import { AiQuotationError } from "@/features/quotations/server/ai-quotation-config";
import { getAiReceptionEstimate } from "@/features/quotations/server/get-ai-reception-estimate";
import {
  createAiReceptionQuotationToken,
  getLiveQuotationTokenDigest,
  verifyReceptionRequestToken,
} from "@/lib/security/live-quotation-token";

type Result =
  | { status: "success"; quotation: Extract<ReceptionQuotation, { source: "ai" }> }
  | { status: "error"; message: string };

export async function createAiReceptionQuotation(input: { requestToken: string }): Promise<Result> {
  try {
    const branch = await getEmployeeSessionBranch();
    if (!branch) return { status: "error", message: "La sesión de la sucursal ya no es válida. Vuelve a iniciar sesión." };
    if (!input || typeof input.requestToken !== "string") {
      return { status: "error", message: "La solicitud de cotización no es válida." };
    }
    const request = verifyReceptionRequestToken(input.requestToken);
    if (!request || request.branchId !== branch.id) {
      return { status: "error", message: "La recepción expiró. Solicita una nueva cotización." };
    }
    if (Date.now() < request.expiresAt) {
      return { status: "error", message: "Espera a que termine el tiempo del técnico para cotizar con AI." };
    }
    const items = await getAiReceptionEstimate(request, getLiveQuotationTokenDigest(input.requestToken));
    // La investigación puede tardar: se revisa de nuevo antes de emitir el permiso.
    const currentBranch = await getEmployeeSessionBranch();
    const currentRequest = verifyReceptionRequestToken(input.requestToken);
    if (!currentBranch || currentBranch.id !== branch.id) {
      return { status: "error", message: "La sesión de la sucursal cambió. Vuelve a iniciar sesión para continuar." };
    }
    if (!currentRequest) {
      return { status: "error", message: "La recepción expiró durante la búsqueda. Solicita una nueva cotización." };
    }
    const { payload, token } = createAiReceptionQuotationToken(
      input.requestToken,
      items,
      await freezePrices(currentRequest),
    );
    return { status: "success", quotation: {
      source: "ai", requestId: payload.requestId, quotedAt: payload.quotedAt,
      items: payload.items, verificationToken: token,
    } };
  } catch (error) {
    if (error instanceof AiQuotationError) {
      console.error("No fue posible estimar la recepción con AI:", error.code, error.diagnostic ?? "");
      return { status: "error", message: error.message };
    }
    console.error("No fue posible estimar la recepción con AI: AI_INTERNAL_ERROR");
    return { status: "error", message: "No fue posible solicitar la cotización con AI. Inténtalo nuevamente." };
  }
}
