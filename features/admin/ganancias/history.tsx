import Link from "next/link";
import { gainAction } from "./actions";
import { actions, button, describe, input, primary, type Rule } from "./model";
import type { AuditsSearchParams } from "@/features/admin/audits/lib/resolve-audits-filters";

function summary(row: Rule | null) {
  if (!row) return "Sin regla";
  if (!row.metodo_calculo) return "Sin activar";
  return describe(row) + (row.activo ? "" : " · Inactiva");
}
export async function GainHistory({ params }: { params: AuditsSearchParams }) {
  const val = (key: string) =>
    typeof params[key] === "string" ? params[key] : "";
  const desde = val("desde"),
    hasta = val("hasta"),
    accion = val("accion");
  const pagina = Math.min(
    100000,
    Math.max(1, parseInt(val("pagina"), 10) || 1),
  );
  const url = (n: number) =>
    "/admin/auditorias?" +
    new URLSearchParams({
      tipo: "ganancias",
      desde,
      hasta,
      accion,
      pagina: String(n),
    });
  const result = await gainAction("historial", {
    desde: desde || null,
    hasta: hasta || null,
    accion: accion || null,
    pagina,
  });
  return (
    <main className="mx-auto max-w-[1200px] space-y-6 px-4 py-8 sm:px-6">
      <header>
        <h1 className="text-3xl font-bold tracking-tight">Auditorías</h1>
        <p className="mt-1 text-sm text-slate-500">
          Historial de reglas y activación del motor de ganancias.
        </p>
        <nav className="mt-6 flex gap-7 border-b border-slate-200 text-sm font-semibold text-slate-600">
          <Link href="/admin/auditorias">Empleados</Link>
          <Link href="/admin/auditorias?tipo=tecnicos">Técnicos</Link>
          <Link
            className="border-b-2 border-blue-600 pb-3 text-blue-700"
            aria-current="page"
            href="/admin/auditorias?tipo=ganancias"
          >
            Ganancias
          </Link>
        </nav>
      </header>
      <form className="flex flex-wrap items-end gap-3 text-sm">
        <input type="hidden" name="tipo" value="ganancias" />
        <label>
          Acción
          <select className={input} name="accion" defaultValue={accion}>
            <option value="">Todas</option>
            {Object.entries(actions).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </select>
        </label>
        <label>
          Desde
          <input
            className={input}
            name="desde"
            type="date"
            defaultValue={desde}
          />
        </label>
        <label>
          Hasta
          <input
            className={input}
            name="hasta"
            type="date"
            defaultValue={hasta}
          />
        </label>
        <button className={primary}>Filtrar</button>
        <Link href="/admin/ganancias" className={button}>
          Volver a reglas
        </Link>
      </form>
      {!result.ok ? (
        <p role="alert">{result.message}</p>
      ) : (
        <>
          <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
            <table className="w-full min-w-[710px] text-left text-sm">
              <thead className="bg-slate-100 text-slate-600">
                <tr>
                  {["Fecha local", "Cambio", "Regla", "Antes", "Después"].map(
                    (h) => (
                      <th key={h} className="p-4">
                        {h}
                      </th>
                    ),
                  )}
                </tr>
              </thead>
              <tbody>
                {result.data.filas.map((row) => {
                  const next = row.valores_nuevos;
                  const activation = row.accion === "ACTIVAR_MOTOR";
                  return (
                    <tr
                      key={row.id}
                      className="border-t border-slate-100 align-top"
                    >
                      <td className="p-4">
                        {new Date(row.creado_en).toLocaleString("es-MX", {
                          timeZone: "America/Mexico_City",
                        })}
                      </td>
                      <td className="p-4 font-medium">{actions[row.accion]}</td>
                      <td className="p-4">
                        {activation
                          ? "Sistema"
                          : [next.tipo || "General", next.marca, next.modelo]
                              .filter(Boolean)
                              .join(" · ")}
                      </td>
                      <td className="p-4 text-slate-600">
                        {summary(row.valores_anteriores)}
                      </td>
                      <td className="p-4">
                        {activation ? "Activo" : summary(next)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            {result.data.filas.length === 0 && (
              <p className="p-6 text-center">Sin cambios para estos filtros.</p>
            )}
          </div>
          <div className="flex items-center gap-3 text-sm">
            {pagina > 1 && (
              <Link href={url(pagina - 1)} className={button}>
                Anterior
              </Link>
            )}
            Página {pagina} · {result.data.total} cambios{" "}
            {pagina * 25 < result.data.total && (
              <Link className={button} href={url(pagina + 1)}>
                Siguiente
              </Link>
            )}
          </div>
        </>
      )}
    </main>
  );
}
