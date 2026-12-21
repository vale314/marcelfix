import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import type { Json } from "@/types/database.types";
import type {
  LiveQuotationRequestPayload,
  LiveQuotationResponseItem,
} from "@/features/quotations/lib/live-quotation-protocol";

export type FrozenPrices = Record<
  string,
  { price: number | null; snapshot: Json }
>;
export type Sale = {
  inicial: number;
  adicional: number | null;
  final: number | null;
};
export function hasFrozenPrices(
  prices: unknown,
  items: { repairTypeId: string }[],
  ai: boolean,
): prices is FrozenPrices {
  if (
    !prices ||
    typeof prices !== "object" ||
    Object.keys(prices).length !== items.length
  )
    return false;
  return items.every((item) => {
    if (!item || typeof item.repairTypeId !== "string") return false;
    const row = (prices as FrozenPrices)[item.repairTypeId];
    return (
      !!row &&
      !!row.snapshot &&
      typeof row.snapshot === "object" &&
      !Array.isArray(row.snapshot) &&
      row.snapshot.version_calculo === 1 &&
      row.snapshot.tipo_reparacion_id === item.repairTypeId &&
      (ai
        ? row.price === null
        : typeof row.price === "number" &&
          Number.isSafeInteger(row.price) &&
          row.price > 0)
    );
  });
}
export async function freezePrices(
  request: LiveQuotationRequestPayload,
  technical?: LiveQuotationResponseItem[],
) {
  if (!request.equipment.catalogModelId)
    throw new Error("Modelo pendiente de identificar.");
  const items =
    technical ?? request.repairs.map(({ repairTypeId }) => ({ repairTypeId }));
  const { data, error } = await createAdminClient().rpc(
    "emitir_precios_comerciales_v1",
    {
      p_modelo: request.equipment.catalogModelId,
      p_trabajos: items,
      p_ia: !technical,
    },
  );
  if (error || !hasFrozenPrices(data, items, !technical))
    throw new Error("Presupuesto comercial no disponible.");
  return data;
}
export async function loadSales(ids: string[]): Promise<Map<string, Sale>> {
  if (!ids.length) return new Map();
  const { data, error } = await createAdminClient().rpc("consultar_ventas_v1", {
    p_ids: [...new Set(ids)],
  });
  if (error || !data || typeof data !== "object" || Array.isArray(data))
    throw new Error("No se pudieron verificar las ventas.");
  return new Map(
    Object.entries(data).map(([id, value]) => {
      if (
        !value ||
        Array.isArray(value) ||
        typeof value !== "object" ||
        typeof value.inicial !== "number" ||
        (value.adicional !== null && typeof value.adicional !== "number") ||
        (value.final !== null && typeof value.final !== "number")
      ) {
        throw new Error("Venta inconsistente.");
      }
      return [
        id,
        {
          inicial: value.inicial,
          adicional: value.adicional,
          final: value.final,
        },
      ];
    }),
  );
}
