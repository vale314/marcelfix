export type Method = "fijo" | "porcentaje" | "formula";
export type Params = {
  metodo_calculo: Method;
  base_porcentaje: "honorarios" | "costo_total" | null;
  porcentaje: number | null;
  monto_base: number | null;
  ganancia_minima: number | null;
  ganancia_maxima: number | null;
};
export type Rule = Params & {
  id: string;
  actualizado_en: string;
  activo: boolean;
  tipo_reparacion_id: string | null;
  marca_id: string | null;
  modelo_id: string | null;
  marca?: string | null;
  modelo?: string | null;
  tipo?: string | null;
};
export type Service = {
  id: string;
  nombre: string;
  categoria: string;
  regla: Rule | null;
  excepciones: number;
};
export type Config = {
  activado_en: string | null;
  general: Rule | null;
  tipos: Service[];
};
export type Price = {
  costo: number;
  base: number;
  sin_limites: number;
  ganancia: number;
  ajuste: number;
  precio: number;
  ganancia_efectiva: number;
  limite: "minimo" | "maximo" | null;
};
export type EventRow = {
  id: string;
  creado_en: string;
  accion: string;
  valores_anteriores: Rule | null;
  valores_nuevos: Rule;
};
export type Page<T> = { total: number; filas: T[] };
export const actions: Record<string, string> = {
  CREAR_REGLA: "Creación",
  MODIFICAR_REGLA: "Edición",
  DESACTIVAR_REGLA: "Desactivación",
  REACTIVAR_REGLA: "Reactivación",
  ACTIVAR_MOTOR: "Activación del motor",
};
export function mx(n: number, precise = false) {
  return n.toLocaleString("es-MX", {
    style: "currency",
    currency: "MXN",
    minimumFractionDigits: 2,
    maximumFractionDigits: precise ? 8 : 2,
  });
}
export function describe(r: Params) {
  const fixed = r.monto_base != null ? mx(r.monto_base) : "";
  const percentage = r.porcentaje
    ? r.porcentaje +
      "% de " +
      (r.base_porcentaje === "honorarios" ? "honorarios" : "costo total")
    : "";
  return [
    [fixed, percentage].filter(Boolean).join(" + "),
    r.ganancia_minima != null ? "mín. " + mx(r.ganancia_minima) : "",
    r.ganancia_maxima != null ? "máx. " + mx(r.ganancia_maxima) : "",
  ]
    .filter(Boolean)
    .join(" · ");
}
export const input =
  "block h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-100";
export const button =
  "inline-flex min-h-10 items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50";
export const primary =
  "inline-flex min-h-10 items-center justify-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50";
