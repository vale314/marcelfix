"use client";
import { useEffect, useRef, useState } from "react";
import { X } from "lucide-react";
import {
  getAdminEquipmentBrands,
  getAdminEquipmentModels,
} from "@/features/admin/equipment-catalog/actions/search-admin-catalog-options";
import { useEquipmentCatalog } from "@/features/employee/reception/hooks/use-equipment-catalog";
import { CatalogAutocomplete } from "@/features/equipment-catalog/components/catalog-autocomplete";
import type { EquipmentCatalogOption } from "@/features/equipment-catalog/lib/equipment-catalog";
import { gainAction } from "./actions";
import {
  button,
  input,
  primary,
  mx,
  type Method,
  type Params,
  type Price,
  type Service,
  type Rule,
} from "./model";

const loaders = {
  getBrands: getAdminEquipmentBrands,
  getModels: getAdminEquipmentModels,
};
const methods: [Method, string][] = [
  ["fijo", "Fija"],
  ["porcentaje", "Porcentaje"],
  ["formula", "Fórmula"],
];
function draft(r: Rule | null) {
  return {
    method: r?.metodo_calculo ?? ("fijo" as Method),
    amount: String(r?.monto_base ?? ""),
    rate: String(r?.porcentaje ?? ""),
    basis: r?.base_porcentaje ?? ("costo_total" as const),
    min: String(r?.ganancia_minima ?? ""),
    max: String(r?.ganancia_maxima ?? ""),
  };
}
type Draft = ReturnType<typeof draft>;
function parse(value: string, percent = false) {
  if (!value.trim()) return null;
  if (
    !(percent ? /^\d{1,3}([.,]\d{1,4})?$/ : /^\d{1,10}([.,]\d{1,2})?$/).test(
      value,
    )
  )
    return NaN;
  return Number(value.replace(",", "."));
}
function validate(d: Draft): Params | string {
  const b = d.method === "porcentaje" ? null : parse(d.amount);
  const p = d.method === "fijo" ? null : parse(d.rate, true);
  const min = d.method === "formula" ? parse(d.min) : null,
    max = d.method === "formula" ? parse(d.max) : null;
  if ([b, min, max].some(Number.isNaN))
    return "Usa pesos positivos o cero con hasta dos decimales.";
  if (Number.isNaN(p))
    return "Escribe un porcentaje entre 0 y 999.9999 con hasta cuatro decimales.";
  if (d.method === "fijo" && b === null)
    return "Indica cuánto quieres ganar por reparación.";
  if (d.method === "porcentaje" && !p)
    return "Indica un porcentaje mayor que cero.";
  if (d.method === "formula" && !b && !p)
    return "Escribe una base o un porcentaje mayor que cero.";
  if (max === 0 || (max !== null && min !== null && max < min))
    return "El máximo debe ser positivo e igual o mayor que el mínimo.";
  return {
    metodo_calculo: d.method,
    monto_base: b,
    porcentaje: p,
    base_porcentaje: p ? d.basis : null,
    ganancia_minima: min,
    ganancia_maxima: max,
  };
}

type Props = {
  type: Service | null;
  rule: Rule | null;
  general: Rule | null;
  exception: boolean;
  onClose: () => void;
  onSave: (msg: string) => Promise<void>;
};
export function RuleEditor({
  type,
  rule,
  general,
  exception,
  onClose,
  onSave,
}: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [d, setD] = useState(() => draft(rule));
  const [r, setR] = useState("700"),
    [h, setH] = useState("300");
  const [zero, setZero] = useState(false),
    [high, setHigh] = useState(false);
  const [brand, setBrand] = useState<EquipmentCatalogOption | null>(null),
    [model, setModel] = useState<EquipmentCatalogOption | null>(null);
  const [brandQuery, setBrandQuery] = useState(""),
    [modelQuery, setModelQuery] = useState("");
  const [specific, setSpecific] = useState(false);
  const [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  const [result, setResult] = useState<{
    key: string;
    price?: Price;
    message?: string;
  } | null>(null);
  const catalog = useEquipmentCatalog(
    { brandId: brand?.id, brandQuery, modelQuery, enabled: exception && !rule },
    loaders,
  );
  const params = validate(d);
  const parts = parse(r),
    labor = parse(h);
  const invalid =
    typeof params === "string"
      ? params
      : parts === null || labor === null || !(parts + labor > 0)
        ? "Indica ambos costos de ejemplo. Su suma debe ser positiva."
        : "";
  const needZero =
    typeof params !== "string" &&
    !params.monto_base &&
    !params.ganancia_minima &&
    (d.method === "fijo" || params.base_porcentaje === "honorarios");
  const needHigh = typeof params !== "string" && (params.porcentaje ?? 0) > 100;
  const request = invalid
    ? ""
    : JSON.stringify({ regla: params, refacciones: parts, honorarios: labor });
  const preview = request && result?.key === request ? result : null;
  const mustSelect = exception && !rule && (!brand || (specific && !model));
  useEffect(() => {
    const el = dialog.current!;
    el.showModal();
    return () => el.close();
  }, []);
  useEffect(() => {
    if (!request) return;
    let active = true;
    const timer = setTimeout(async () => {
      const response = await gainAction("simular", JSON.parse(request));
      if (active)
        setResult(
          response.ok
            ? { key: request, price: response.data }
            : { key: request, message: response.message },
        );
    }, 240);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [request]);
  function change(patch: Partial<Draft>) {
    setD({ ...d, ...patch });
    setZero(false);
    setHigh(false);
    setError("");
  }
  async function save() {
    if (
      typeof params === "string" ||
      busy ||
      mustSelect ||
      !preview?.price ||
      (needZero && !zero) ||
      (needHigh && !high)
    )
      return;
    setBusy(true);
    setError("");
    const res = await gainAction("guardar", {
      ...params,
      id: rule?.id ?? null,
      actualizado_en: rule?.actualizado_en ?? null,
      tipo_reparacion_id: type?.id ?? null,
      marca_id: rule?.marca_id ?? brand?.id ?? null,
      modelo_id: rule?.modelo_id ?? (specific ? (model?.id ?? null) : null),
      confirmar_cero: zero,
      confirmar_tasa: high,
    });
    if (res.ok)
      await onSave(
        "Regla guardada. Los presupuestos ya emitidos conservan sus condiciones.",
      );
    else {
      setError(res.message);
      setBusy(false);
    }
  }
  function field(
    label: string,
    value: string,
    changeValue: (v: string) => void,
    placeholder = "0.00",
  ) {
    return (
      <label className="block text-sm font-medium text-slate-700">
        {label}
        <input
          className={input + " mt-1"}
          type="text"
          inputMode="decimal"
          autoComplete="off"
          maxLength={14}
          placeholder={placeholder}
          value={value}
          onChange={(e) => changeValue(e.target.value)}
        />
      </label>
    );
  }
  const price = preview?.price;
  return (
    <dialog
      ref={dialog}
      aria-labelledby="gain-title"
      className="m-auto max-h-[92dvh] w-[min(940px,96vw)] overflow-y-auto rounded-2xl bg-white text-slate-900 shadow-xl backdrop:bg-slate-950/45"
      onCancel={(e) => {
        e.preventDefault();
        if (!busy) onClose();
      }}
    >
      <div className="flex items-start justify-between gap-2 border-b border-slate-200 p-5">
        <div>
          <p className="mb-1 text-xs font-semibold tracking-wide text-blue-700 uppercase">
            {exception
              ? "Excepción"
              : type
                ? "Regla por subcategoría"
                : "Respaldo del sistema"}
          </p>
          <h2 id="gain-title" className="text-xl font-bold">
            {type?.nombre ?? "Regla general"}
          </h2>
          {rule?.marca && (
            <p>
              {rule.marca} · {rule.modelo ?? "Todos los modelos"}
              {!rule.activo && " · Inactiva"}
            </p>
          )}
        </div>
        <button
          disabled={busy}
          onClick={onClose}
          aria-label="Cerrar"
          className="rounded-lg p-2 hover:bg-slate-100"
        >
          <X size={19} />
        </button>
      </div>
      <fieldset
        disabled={busy}
        className="grid min-w-0 gap-6 p-5 md:grid-cols-2"
      >
        <div className="space-y-4">
          {exception && !rule && (
            <>
              <CatalogAutocomplete
                name="gainBrand"
                label="Marca"
                placeholder="Buscar marca"
                value={brand}
                query={brandQuery}
                section={catalog.brands}
                emptyMessage="No hay marcas para esta búsqueda."
                onQueryChange={(v) => {
                  setBrand(null);
                  setBrandQuery(v);
                  setModel(null);
                  setModelQuery("");
                }}
                onSelect={(b) => {
                  setBrand(b);
                  setBrandQuery(b.name);
                  setModel(null);
                  setModelQuery("");
                }}
              />
              <label className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={specific}
                  onChange={(e) => setSpecific(e.target.checked)}
                />
                Solo para un modelo de esta marca
              </label>
              {specific && (
                <CatalogAutocomplete
                  name="gainModel"
                  label="Modelo"
                  placeholder="Buscar modelo"
                  value={model}
                  query={modelQuery}
                  disabled={!brand}
                  section={catalog.models}
                  emptyMessage="Sin modelos disponibles."
                  onQueryChange={(v) => {
                    setModel(null);
                    setModelQuery(v);
                  }}
                  onSelect={(m) => {
                    setModel(m);
                    setModelQuery(m.name);
                  }}
                />
              )}
            </>
          )}
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-semibold">Cómo calcular la ganancia</h3>
            {type && general && (
              <button
                className="text-xs font-semibold text-blue-700 hover:underline"
                onClick={() => change(draft(general))}
              >
                Copiar general
              </button>
            )}
          </div>
          <div className="grid grid-cols-3 rounded-lg bg-slate-100 p-1">
            {methods.map(([id, label]) => (
              <button
                key={id}
                aria-pressed={d.method === id}
                onClick={() => {
                  if (d.method !== id) change({ ...draft(null), method: id });
                }}
                className={
                  "rounded-md py-2 text-sm font-semibold " +
                  (d.method === id
                    ? "bg-white text-blue-700 shadow-sm"
                    : "text-slate-600")
                }
              >
                {label}
              </button>
            ))}
          </div>
          {d.method === "fijo" && (
            <p className="text-sm text-slate-500">
              El monto se suma al costo del taller en cada reparación.
            </p>
          )}
          {d.method !== "porcentaje" &&
            field(
              d.method === "fijo" ? "Ganancia fija ($)" : "Base opcional ($)",
              d.amount,
              (x) => change({ amount: x }),
            )}
          {d.method !== "fijo" && (
            <>
              {field(
                d.method === "formula"
                  ? "Porcentaje opcional (%)"
                  : "Porcentaje (%)",
                d.rate,
                (x) => change({ rate: x }),
                "15",
              )}
              <label className="block text-sm font-medium">
                Aplicar el porcentaje sobre
                <select
                  className={input + " mt-1"}
                  value={d.basis}
                  onChange={(e) =>
                    change({ basis: e.target.value as Draft["basis"] })
                  }
                >
                  <option value="costo_total">Refacciones y honorarios</option>
                  <option value="honorarios">Solo honorarios</option>
                </select>
              </label>
            </>
          )}
          {d.method === "formula" && (
            <>
              <div className="grid grid-cols-2 gap-3">
                {field(
                  "Mínimo ($)",
                  d.min,
                  (x) => change({ min: x }),
                  "Sin mínimo",
                )}
                {field(
                  "Máximo ($)",
                  d.max,
                  (x) => change({ max: x }),
                  "Sin máximo",
                )}
              </div>
              <p className="text-sm text-slate-500">
                {Number(parse(d.max)) > 0
                  ? "La ganancia se limita a " +
                    mx(parse(d.max)!) +
                    " antes del redondeo. "
                  : ""}
                Deja en blanco el límite que no quieras aplicar.
              </p>
            </>
          )}
          {needZero && (
            <label className="flex items-start gap-2 text-sm text-amber-900">
              <input
                className="mt-1"
                type="checkbox"
                checked={zero}
                onChange={(e) => setZero(e.target.checked)}
              />
              {d.method === "fijo"
                ? "Acepto una ganancia de $0 antes del redondeo."
                : "Acepto ganar $0 si el técnico no cobra honorarios."}
            </label>
          )}
          {needHigh && (
            <label className="flex items-start gap-2 text-sm text-amber-900">
              <input
                type="checkbox"
                checked={high}
                onChange={(e) => setHigh(e.target.checked)}
              />
              Confirmo que el porcentaje supera el 100% de la base.
            </label>
          )}
        </div>
        <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
          <h3 className="font-semibold">Simulador de venta</h3>
          <p className="mt-1 mb-4 text-xs text-slate-500">
            Prueba otros costos sin registrar una cotización.
          </p>
          <div className="grid grid-cols-2 gap-2">
            {field("Refacciones ($)", r, setR)}
            {field("Honorarios ($)", h, setH)}
          </div>
          <div aria-live="polite" className="mt-4 text-sm">
            {!price ? (
              <p className="py-3 text-slate-600">
                {invalid || preview?.message || "Calculando…"}
              </p>
            ) : (
              <dl className="divide-y divide-slate-200">
                {(
                  [
                    ["Costo del taller", price.costo],
                    ...(d.method !== "fijo"
                      ? [["Base del porcentaje", price.base]]
                      : []),
                    ["Ganancia calculada", price.sin_limites],
                    [
                      price.limite === "minimo"
                        ? "Con mínimo aplicado"
                        : price.limite === "maximo"
                          ? "Con máximo aplicado"
                          : "Ganancia con límites",
                      price.ganancia,
                    ],
                    ["Ajuste al peso", price.ajuste],
                    ["Ganancia efectiva", price.ganancia_efectiva],
                    ["Precio al cliente", price.precio],
                  ] as [string, number][]
                ).map(([label, value]) => (
                  <div
                    key={label}
                    className={
                      "flex flex-wrap justify-between gap-1 py-2.5 " +
                      (label === "Precio al cliente"
                        ? "text-lg font-bold text-blue-800"
                        : label === "Ganancia efectiva"
                          ? "font-semibold text-emerald-700"
                          : "text-slate-700")
                    }
                  >
                    <dt>{label}</dt>
                    <dd className="font-semibold tabular-nums">
                      {mx(value, true)}
                    </dd>
                  </div>
                ))}
              </dl>
            )}
          </div>
        </div>
      </fieldset>
      <footer className="flex flex-wrap items-center justify-end gap-3 border-t border-slate-200 p-5">
        {error && (
          <p role="alert" className="mr-auto max-w-md text-sm text-red-700">
            {error}
          </p>
        )}
        <button className={button} disabled={busy} onClick={onClose}>
          Cancelar
        </button>
        <button
          className={primary}
          disabled={
            busy ||
            !price ||
            mustSelect ||
            (needZero && !zero) ||
            (needHigh && !high)
          }
          onClick={save}
        >
          {busy ? "Guardando…" : "Guardar regla"}
        </button>
      </footer>
    </dialog>
  );
}
