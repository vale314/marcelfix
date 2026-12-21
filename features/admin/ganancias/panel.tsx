"use client";
import { useEffect, useState } from "react";
import { ChevronDown, Plus, Search, SlidersHorizontal } from "lucide-react";
import { gainAction } from "./actions";
import { RuleEditor } from "./rule-editor";
import {
  button,
  describe,
  input,
  primary,
  type Config,
  type Rule,
  type Service,
} from "./model";

type Editing = { type: Service | null; rule: Rule | null; exception: boolean };
const normalize = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
export function GainPanel({ initial }: { initial: Config }) {
  const [config, setConfig] = useState(initial);
  const [editor, setEditor] = useState<Editing | null>(null);
  const [expanded, setExpanded] = useState("");
  const [filter, setFilter] = useState("");
  const [category, setCategory] = useState("");
  const [missing, setMissing] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [refresh, setRefresh] = useState(0);
  const [confirm, setConfirm] = useState(false);
  const total = config.tipos.length;
  const complete = config.tipos.filter((t) => t.regla).length;
  const ready = complete === total && !!config.general;
  const displayed = config.tipos.filter(
    (t) =>
      (!category || t.categoria === category) &&
      (!missing || !t.regla) &&
      normalize(t.categoria + " " + t.nombre).includes(normalize(filter)),
  );
  async function reload(message: string) {
    setEditor(null);
    setLoading(true);
    setNotice(message);
    setError("");
    const next = await gainAction("config", {});
    if (next.ok) {
      setConfig(next.data);
      setRefresh((n) => n + 1);
    } else setError("Recarga la página para obtener el estado vigente.");
    setLoading(false);
  }
  async function activate() {
    if (loading || !ready || !confirm) return;
    setLoading(true);
    const res = await gainAction("activar", { confirmar: true });
    if (res.ok) await reload("Motor activado.");
    else {
      setError(res.message);
      setLoading(false);
    }
  }
  return (
    <>
      <section className="grid gap-4 md:grid-cols-2">
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between gap-3">
            <h2 className="font-semibold">Configuración inicial</h2>
            <span
              className={
                config.activado_en
                  ? "text-sm font-semibold text-emerald-700"
                  : "text-sm font-semibold text-amber-700"
              }
            >
              {config.activado_en ? "Motor activo" : "Sin activar"}
            </span>
          </div>
          <p className="mt-3 text-sm text-slate-600">
            <strong className="text-slate-950">
              {complete} de {total}
            </strong>{" "}
            subcategorías con regla propia
          </p>
          <progress
            className="mt-2 block h-2 w-full overflow-hidden rounded-full accent-blue-600"
            max={total || 1}
            value={complete}
            aria-label="Avance de configuración"
          />
          {!config.activado_en && (
            <div className="mt-3 text-sm text-slate-600">
              <p className="mb-2 font-medium text-amber-800">
                Las nuevas cotizaciones están en pausa hasta que actives el motor.
              </p>
              {ready ? (
                <>
                  <label className="flex gap-2">
                    <input
                      type="checkbox"
                      checked={confirm}
                      onChange={(e) => setConfirm(e.target.checked)}
                    />
                    Entiendo que la activación es permanente. Podré editar los
                    importes después.
                  </label>
                  <button
                    className={primary + " mt-3"}
                    disabled={!confirm || loading || !!error}
                    onClick={activate}
                  >
                    Activar motor
                  </button>
                </>
              ) : (
                "Completa la regla general y una base por subcategoría para activar el motor."
              )}
            </div>
          )}
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-semibold">Regla general</h2>
            <button
              type="button"
              disabled={loading}
              className={button}
              onClick={() =>
                setEditor({
                  type: null,
                  rule: config.general,
                  exception: false,
                })
              }
            >
              <SlidersHorizontal size={16} />
              {config.general ? "Editar general" : "Configurar general"}
            </button>
          </div>
          <p className="mt-2 font-semibold text-blue-700">
            {config.general ? describe(config.general) : "Pendiente"}
          </p>
          <p className="mt-2 text-sm text-slate-500">
            Se usa solo si el modelo, la marca y la subcategoría no tienen una
            regla activa.
          </p>
        </div>
      </section>
      {notice && (
        <p
          role="status"
          className="rounded-lg bg-emerald-50 p-3 text-sm font-medium text-emerald-800"
        >
          {notice}
        </p>
      )}
      {error && (
        <p role="alert" className="text-sm text-red-700">
          {error}
        </p>
      )}
      <section className="rounded-xl border border-slate-200 bg-white shadow-sm">
        <div className="flex flex-wrap items-center gap-3 p-4">
          <label className="relative min-w-44 flex-1">
            <Search
              className="absolute top-3 left-3 text-slate-400"
              size={16}
            />
            <input
              className={input + " pl-10"}
              aria-label="Buscar reparación"
              placeholder="Buscar reparación"
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
            />
          </label>
          <select
            aria-label="Categoría"
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className={input + " sm:w-auto"}
          >
            <option value="">Todas las categorías</option>
            {[...new Set(config.tipos.map((t) => t.categoria))].map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
          <label className="flex items-center gap-2 text-sm font-medium">
            <input
              type="checkbox"
              checked={missing}
              onChange={(e) => setMissing(e.target.checked)}
            />
            Solo pendientes ({total - complete})
          </label>
        </div>
        <div className="hidden grid-cols-[1fr_1fr_15rem] gap-3 border-y border-slate-200 bg-slate-50 px-5 py-3 text-xs font-semibold tracking-wide text-slate-500 uppercase md:grid">
          <span>Subcategoría</span>
          <span>Ganancia base</span>
          <span className="text-right">Configuración</span>
        </div>
        {displayed.length === 0 && (
          <p className="px-5 py-8 text-center text-slate-500">
            No hay reparaciones con estos filtros.
          </p>
        )}
        {displayed.map((t) => (
          <div
            key={t.id}
            className="border-b border-slate-100 last:border-none"
          >
            <div className="grid items-center gap-3 px-5 py-4 text-sm md:grid-cols-[1fr_1fr_15rem]">
              <div>
                <div className="mb-1 text-xs text-slate-500">{t.categoria}</div>
                <div className="font-semibold text-slate-950">{t.nombre}</div>
              </div>
              {t.regla ? (
                <p>{describe(t.regla)}</p>
              ) : (
                <p className="font-medium text-amber-700">
                  {config.activado_en
                    ? "Pendiente · usa la general si no hay excepción"
                    : "Pendiente"}
                </p>
              )}
              <div className="flex items-center gap-2 md:justify-end">
                <button
                  className="font-semibold text-blue-700 hover:underline"
                  disabled={loading}
                  onClick={() =>
                    setEditor({ type: t, rule: t.regla, exception: false })
                  }
                >
                  {t.regla ? "Editar" : "Definir"}
                </button>
                <button
                  className={button + " px-2 text-xs whitespace-nowrap"}
                  aria-expanded={expanded === t.id}
                  onClick={() => setExpanded(expanded === t.id ? "" : t.id)}
                >
                  Excepciones ({t.excepciones}) <ChevronDown size={14} />
                </button>
              </div>
            </div>
            {expanded === t.id && (
              <Exceptions
                key={t.id + refresh}
                type={t}
                onEdit={(rule) => setEditor({ type: t, rule, exception: true })}
                reload={reload}
              />
            )}
          </div>
        ))}
      </section>
      {editor && (
        <RuleEditor
          {...editor}
          general={config.general}
          onClose={() => setEditor(null)}
          onSave={reload}
        />
      )}
    </>
  );
}

function Exceptions({
  type,
  onEdit,
  reload,
}: {
  type: Service;
  onEdit: (rule: Rule | null) => void;
  reload: (message: string) => Promise<void>;
}) {
  const [page, setPage] = useState(1);
  const [data, setData] = useState<{ filas: Rule[]; total: number } | null>(
    null,
  );
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    let active = true;
    gainAction("reglas", {
      tipo_reparacion_id: type.id,
      excepciones: true,
      pagina: page,
    }).then((res) => {
      if (!active) return;
      if (res.ok) setData(res.data);
      else setError(res.message);
    });
    return () => {
      active = false;
    };
  }, [type.id, page]);
  async function toggle(r: Rule) {
    if (busy) return;
    setBusy(true);
    const res = await gainAction("estado", {
      id: r.id,
      actualizado_en: r.actualizado_en,
      activo: !r.activo,
    });
    if (res.ok)
      await reload(r.activo ? "Excepción desactivada." : "Excepción activa.");
    else {
      setError(res.message);
      setBusy(false);
    }
  }
  return (
    <div className="space-y-3 border-t border-slate-200 bg-slate-50 px-5 py-4 text-sm">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-slate-600">
          El modelo tiene prioridad sobre la marca. Se aplica una sola regla.
        </p>
        <button className={button} onClick={() => onEdit(null)}>
          <Plus size={16} />
          Agregar excepción
        </button>
      </div>
      {error && (
        <p role="alert" className="text-red-700">
          {error}
        </p>
      )}
      {!data && !error && <p>Cargando excepciones…</p>}
      {data?.filas.map((r) => (
        <div
          key={r.id}
          className="flex flex-wrap items-center gap-4 rounded-lg border border-slate-200 bg-white p-3"
        >
          <span className="font-semibold">
            {r.marca} · {r.modelo ?? "Todos los modelos"}
          </span>
          <span className="flex-1">{describe(r)}</span>
          {!r.activo && (
            <span className="text-xs font-semibold text-slate-500">
              Inactiva
            </span>
          )}
          <button
            disabled={busy}
            className="font-medium text-blue-700"
            onClick={() => onEdit(r)}
          >
            Editar
          </button>
          <button disabled={busy} className={button} onClick={() => toggle(r)}>
            {r.activo ? "Desactivar" : "Reactivar"}
          </button>
        </div>
      ))}
      {data && data.total > 25 && (
        <div className="flex items-center gap-3">
          <button
            className={button}
            disabled={page <= 1}
            onClick={() => {
              setData(null);
              setPage(page - 1);
            }}
          >
            Anterior
          </button>
          Página {page}
          <button
            className={button}
            disabled={page * 25 >= data.total}
            onClick={() => {
              setData(null);
              setPage(page + 1);
            }}
          >
            Siguiente
          </button>
        </div>
      )}
    </div>
  );
}
