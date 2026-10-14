begin;

create or replace view public.folios_pendientes_envio_taller_v1
with (security_invoker = true)
as
select f.*
from public.folios as f
where
  -- El equipo todavía permanece en la sucursal.
  f.estado_global = 'en_sucursal'
  and f.entregado_en is null

  -- V1 permite un único recorrido por folio y dirección.
  and not exists (
    select 1
    from public.traslados as t
    where t.folio_id = f.id
  )

  -- Un equipo con todas sus reparaciones rechazadas no viaja.
  and exists (
    select 1
    from public.reparaciones as r
    where r.folio_id = f.id
      and r.estado = 'autorizada'
  )

  -- Todos los subfolios deben estar cotizados técnicamente,
  -- respondidos y con estados coherentes.
  and not exists (
    select 1
    from public.reparaciones as r
    left join public.cotizaciones as c
      on c.reparacion_id = r.id
    where r.folio_id = f.id
      and (
        c.id is null
        or c.cotizada_por_tecnico_id is null

        or c.estado_cotizacion not in (
          'autorizada',
          'rechazada'
        )

        -- Los adicionales pertenecen al proceso dentro del taller.
        or c.monto_recotizacion is not null

        or r.estado not in (
          'autorizada',
          'rechazada_por_cliente',
          'rechazada_por_tecnico'
        )

        or (
          r.estado = 'autorizada'
          and c.estado_cotizacion <> 'autorizada'
        )

        or (
          r.estado in (
            'rechazada_por_cliente',
            'rechazada_por_tecnico'
          )
          and c.estado_cotizacion <> 'rechazada'
        )

        or (
          r.estado = 'autorizada'
          and (
            c.monto_refacciones + c.monto_honorarios
          ) <= 0
        )
      )
  )

  -- Anticipo obligatorio: al menos la mitad del importe autorizado.
  -- La comparación conserva la precisión de numeric, incluso
  -- cuando el total contiene un número impar de centavos.
  and exists (
    select 1
    from public.pagos as p
    where p.folio_id = f.id
      and p.tipo_pago = 'anticipo'
      and p.monto > 0
      and p.monto * 2 >= (
        select coalesce(
          sum(
            c.monto_refacciones + c.monto_honorarios
          ),
          0
        )
        from public.reparaciones as r
        join public.cotizaciones as c
          on c.reparacion_id = r.id
        where r.folio_id = f.id
          and r.estado = 'autorizada'
          and c.estado_cotizacion = 'autorizada'
      )
  );

revoke all
on table public.folios_pendientes_envio_taller_v1
from public, anon, authenticated;

grant select
on table public.folios_pendientes_envio_taller_v1
to service_role;

comment on view public.folios_pendientes_envio_taller_v1 is
  'Folios elegibles para su primer envio al taller. El servidor debe limitar la consulta a la sucursal de la sesion.';

notify pgrst, 'reload schema';

commit;