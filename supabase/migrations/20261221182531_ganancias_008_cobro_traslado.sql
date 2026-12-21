-- MarcelFix · 008. Anticipo, traslado y saldo final sobre ventas.
begin;
set local lock_timeout = '5s';
create or replace function private.resumen_cobro_entrega_v1(p_folio_id uuid)
returns table (
  total_centavos bigint,
  anticipo_centavos bigint,
  liquidacion_centavos bigint,
  pagado_centavos bigint,
  saldo_centavos bigint,
  favor_centavos bigint,
  precios_confirmados boolean
)
language sql
stable
security invoker
set search_path = ''
as $$
  with trabajos as (
    select
      coalesce(sum(case
        when r.estado = 'finalizada' and c.estado_cotizacion = 'autorizada'
          then venta.final * 100
        else 0 end), 0)::bigint as total,
      count(*) > 0 and coalesce(bool_and(case
        when r.estado in ('rechazada_por_cliente', 'rechazada_por_tecnico') then true
        else r.estado = 'finalizada' and c.id is not null
          and c.estado_cotizacion = 'autorizada'
          and venta.final is not null and (c.monto_recotizacion is null or c.estado_recotizacion='autorizada')
        end), false) as confirmado
    from public.reparaciones r
    left join public.cotizaciones c on c.reparacion_id = r.id
    left join lateral private.precios_reparacion_v1(r.id) venta on true
    where r.folio_id = p_folio_id
  ), abonos as (
    select
      coalesce(sum(p.monto * 100) filter (where p.tipo_pago = 'anticipo'), 0)::bigint as anticipo,
      coalesce(sum(p.monto * 100) filter (where p.tipo_pago = 'liquidacion'), 0)::bigint as liquidacion
    from public.pagos p where p.folio_id = p_folio_id
  )
  select t.total, a.anticipo, a.liquidacion, a.anticipo + a.liquidacion,
    greatest(t.total - a.anticipo - a.liquidacion, 0),
    greatest(a.anticipo + a.liquidacion - t.total, 0), t.confirmado
  from trabajos t cross join abonos a;
$$;

create or replace view public.folios_pendientes_envio_taller_v1
with (security_invoker = true)
as
-- Conservar las columnas y su orden: esta vista es anterior al catálogo.
select f.id, f.folio, f.sucursal_id, f.cliente_nombre, f.cliente_telefono,
  f.marca, f.modelo, f.capacidad, f.color, f.imei, f.numero_serie, f.numero_modelo,
  f.fuente_identificacion, f.producto_externo_id, f.descripcion_problema,
  f.estado_global, f.recibido_por_empleado_id, f.entregado_por_empleado_id,
  f.observaciones_entrega, f.entregado_en, f.creado_en, f.actualizado_en, f.es_urgente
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
            (select inicial from private.precios_reparacion_v1(r.id))
          ) <= 0
        )
      )
  )

  -- Recepción normal: mitad del precio comercial autorizado.
  -- Recepción de IA: mitad del máximo que aceptó el cliente al recibir.
  -- Se mantiene un anticipo; el saldo definitivo se liquida en la entrega.
  -- Solo se suman las reparaciones autorizadas y se conserva precisión numeric.
  and exists (
    select 1
    from public.pagos as p
    where p.folio_id = f.id
      and p.tipo_pago = 'anticipo'
      and p.monto > 0
      and p.monto * 2 >= (
        select coalesce(
          sum(
            case when e.id is not null then e.monto_maximo
              else (select inicial from private.precios_reparacion_v1(r.id)) end
          ),
          0
        )
        from public.reparaciones as r
        join public.cotizaciones as c
          on c.reparacion_id = r.id
        left join public.estimaciones_ia as e
          on e.reparacion_id = r.id
        where r.folio_id = f.id
          and r.estado = 'autorizada'
          and c.estado_cotizacion = 'autorizada'
      )
  );



commit;
