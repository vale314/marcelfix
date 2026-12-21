"use server";

import { getAdminCatalogSession } from "@/features/admin/equipment-catalog/queries/get-admin-catalog-session";
import type { Json } from "@/types/database.types";
import type { Config, EventRow, Page, Price, Rule } from "./model";

const rpc = {
  config: "consultar_configuracion_ganancias_v1",
  reglas: "consultar_reglas_ganancias_v1",
  simular: "simular_ganancia_v1",
  guardar: "guardar_regla_ganancia_v1",
  estado: "cambiar_estado_regla_ganancia_v1",
  activar: "activar_motor_ganancias_v1",
  historial: "consultar_historial_ganancias_v1",
} as const;

type ResultMap = {
  config: Config;
  historial: Page<EventRow>;
  reglas: Page<Rule>;
  simular: Price;
  guardar: Rule;
  estado: Rule;
  activar: { activado_en: string };
};
const messages: Record<string, string> = {
  MF_CATALOGO_INVALIDO: "Elige una marca y un modelo vigentes del catálogo.",
  MF_REGLA_DESACTUALIZADA:
    "La regla cambió en otra pestaña. Recarga antes de volver a editarla.",
  MF_REGLA_INVALIDA:
    "Verifica el método, los decimales y los límites de la ganancia.",
  MF_COSTOS_INVALIDOS:
    "Revisa los costos de ejemplo. Su suma debe ser positiva.",
  MF_COBERTURA_INCOMPLETA:
    "Faltan reglas. Recarga y revisa las opciones pendientes.",
  MF_PRECIO_FUERA_DE_RANGO: "El total supera el importe permitido.",
  MF_ADMIN_MFA: "Vuelve a iniciar sesión y completa la verificación.",
  MF_CONFIRMAR_CERO: "Confirma que aceptas una posible ganancia de cero pesos.",
  MF_CONFIRMAR_TASA: "Confirma el porcentaje superior a 100%.",
};
export async function gainAction<K extends keyof ResultMap>(
  op: K,
  data: Json,
): Promise<{ ok: true; data: ResultMap[K] } | { ok: false; message: string }> {
  try {
    if (
      typeof op !== "string" ||
      !Object.hasOwn(rpc, op) ||
      !data ||
      Array.isArray(data) ||
      typeof data !== "object" ||
      JSON.stringify(data).length > 4096
    )
      return { ok: false, message: "Datos de la solicitud inválidos." };
    const session = await getAdminCatalogSession();
    if (!session) return { ok: false, message: messages.MF_ADMIN_MFA };
    const result = await session.supabase
      .rpc(rpc[op] as (typeof rpc)[keyof typeof rpc], { p_datos: data })
      .abortSignal(AbortSignal.timeout(15000));
    if (result.error || !result.data) {
      const err = result.error;
      return {
        ok: false,
        message:
          err?.code === "23505"
            ? "Ya existe una regla para esta selección. Revisa las excepciones inactivas."
            : (messages[err?.message ?? ""] ??
              "No se pudo completar la operación. Recarga y verifica si quedó registrada."),
      };
    }
    return { ok: true, data: result.data as ResultMap[K] };
  } catch {
    return {
      ok: false,
      message:
        "No se pudo verificar la respuesta. Recarga antes de reintentar.",
    };
  }
}
