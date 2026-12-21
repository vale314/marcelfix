import "server-only";

import { getWorkshopSession } from "@/features/technician/auth/queries/get-workshop-session";
import {
  aiQuotationPageSize,
  isQuotationUuid,
  parsePendingAiQuotations,
  type PendingAiQuotation,
  type PendingAiQuotationsPage,
} from "@/features/technician/quotations/lib/pending-ai-quotations";
import { createAdminClient } from "@/lib/supabase/admin";

type QueryResult<T> = { status: "success"; data: T } | { status: "error"; message: string };

async function readPending(folioId?: string, offset = 0): Promise<QueryResult<PendingAiQuotationsPage> | null> {
  try {
    if (!await getWorkshopSession()) return null;
    const { data, error } = await createAdminClient()
      .rpc("consultar_pendientes_cotizacion_ia_v1", {
        ...(folioId ? { p_folio_id: folioId } : {}),
        p_desde: offset,
        p_limite: folioId ? 1 : aiQuotationPageSize,
      })
      .abortSignal(AbortSignal.timeout(12_000));
    if (error) {
      console.error("Error al consultar cotizaciones técnicas pendientes de IA:", error.code);
      return { status: "error", message: "No fue posible consultar las cotizaciones pendientes. Inténtalo nuevamente." };
    }
    const parsed = parsePendingAiQuotations(data);
    if (!parsed) return { status: "error", message: "No fue posible validar las cotizaciones pendientes. Actualiza la página." };
    return { status: "success", data: parsed };
  } catch {
    console.error("Error interno al consultar las cotizaciones pendientes de IA.");
    return { status: "error", message: "No fue posible consultar las cotizaciones pendientes. Inténtalo nuevamente." };
  }
}

export async function getWorkshopAiQuotations(page = 1): Promise<QueryResult<PendingAiQuotationsPage> | null> {
  const safePage = Number.isSafeInteger(page) && page >= 1 && page <= 50_001 ? page : 1;
  return readPending(undefined, (safePage - 1) * aiQuotationPageSize);
}

export async function getWorkshopAiQuotation(folioId: string): Promise<
  QueryResult<PendingAiQuotation> | { status: "not_found" } | null
> {
  if (!isQuotationUuid(folioId)) return { status: "not_found" };
  const result = await readPending(folioId.toLowerCase());
  if (!result || result.status === "error") return result;
  const request = result.data.requests[0];
  return request ? { status: "success", data: request } : { status: "not_found" };
}
