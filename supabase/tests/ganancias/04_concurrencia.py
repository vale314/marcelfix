"""F13. Se ejecuta tras 03_recorrido.sql en PostgreSQL local con psql y Python 3."""

import os
import subprocess
from concurrent.futures import ThreadPoolExecutor
from threading import Barrier


def sql(query, **kwargs):
    return subprocess.run(
        ["psql", "-XAtq", "-v", "ON_ERROR_STOP=1"],
        input=query,
        text=True,
        capture_output=True,
        timeout=15,
        **kwargs,
    )


def main():
    host = os.environ.get("PGHOST", "")
    if host not in ("localhost", "127.0.0.1", "::1") and not host.startswith("/"):
        raise SystemExit("Usa PGHOST local explícito para esta prueba.")
    database = os.environ.get("PGDATABASE", "")
    if not database.startswith("mf_prueba_") or sql(
        "select current_database()", check=True
    ).stdout.strip() != database:
        raise SystemExit("Se requiere la base local mf_prueba_* utilizada en 03.")
    # Las dos cajas revisaron exactamente el mismo folio antes de confirmar.
    command = sql("""
        select format(
          'select public.registrar_liquidacion_folio_v1(%L,%L,repeat(''1'',64),%L::jsonb,''efectivo'');',
          sucursal_id, id, jsonb_build_object('totalCents',total_centavos,
          'paidCents',pagado_centavos,'balanceCents',saldo_centavos,'updatedAt',actualizado_en))
        from public.folios_entregas_sucursal_v1
        where total_centavos=160100 and saldo_centavos=80050 and estado_global='listo_para_entregar';
    """, check=True).stdout.strip()
    if not command or len(command.splitlines()) != 1:
        raise SystemExit("Ejecuta 03 sobre una copia nueva antes de cada prueba de concurrencia.")
    ready = Barrier(2)

    def charge(_):
        ready.wait(timeout=10)
        # Se retiene el bloqueo para que la segunda operación lea la versión ya confirmada.
        return sql("begin; set local role service_role; " + command + " select pg_sleep(0.4); commit;")

    with ThreadPoolExecutor(max_workers=2) as pool:
        results = list(pool.map(charge, [1, 2]))
    failed = [r for r in results if r.returncode]
    if len(failed) != 1 or "REVISION_DESACTUALIZADA" not in failed[0].stderr:
        raise RuntimeError([r.stderr for r in results])
    count = sql("""
        select count(*) from public.folios_entregas_sucursal_v1 f
        join public.pagos p on p.folio_id=f.id where f.total_centavos=160100
        and f.saldo_centavos=0 and p.tipo_pago='liquidacion' and p.monto=800.50;
    """, check=True).stdout.strip()
    if count != "1":
        raise RuntimeError("Se esperaba un único cobro y saldo cero.")
    print("OK • dos sesiones de caja, una liquidación de $800.50 y saldo cero")


if __name__ == "__main__":
    main()
