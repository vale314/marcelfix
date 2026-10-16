-- Recepción física de regreso, liquidación y entrega al cliente (V1).
-- El servidor valida la sesión de sucursal antes de invocar estas operaciones.
-- No se concede acceso a los clientes anon/authenticated.

create function private.resumen_cobro_entrega_v1(p_folio_id uuid)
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
          then (c.monto_refacciones + c.monto_honorarios
            + case when c.estado_recotizacion = 'autorizada'
              then c.monto_recotizacion else 0 end) * 100
        else 0 end), 0)::bigint as total,
      count(*) > 0 and coalesce(bool_and(case
        when r.estado in ('rechazada_por_cliente', 'rechazada_por_tecnico') then true
        else r.estado = 'finalizada' and c.id is not null
          and c.estado_cotizacion = 'autorizada'
          and (c.monto_recotizacion is null
            or c.estado_recotizacion in ('autorizada', 'rechazada'))
        end), false) as confirmado
    from public.reparaciones r
    left join public.cotizaciones c on c.reparacion_id = r.id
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

create view public.folios_pendientes_recepcion_sucursal_v1
with (security_invoker = true) as
select f.*, regreso.id as traslado_regreso_id, regreso.enviado_en as regreso_enviado_en
from public.folios f
join public.traslados regreso on regreso.folio_id = f.id
  and regreso.sucursal_id = f.sucursal_id and regreso.direccion = 'taller_a_sucursal'
  and regreso.recibido_en is null
where f.estado_global = 'en_transito' and f.entregado_en is null
  and exists (select 1 from public.traslados ida
    where ida.folio_id = f.id and ida.sucursal_id = f.sucursal_id
      and ida.direccion = 'sucursal_a_taller' and ida.recibido_en is not null)
  and exists (select 1 from public.reparaciones r where r.folio_id = f.id)
  and not exists (select 1 from public.reparaciones r where r.folio_id = f.id
    and r.estado not in ('finalizada', 'rechazada_por_cliente', 'rechazada_por_tecnico'));

-- Se conservan f.* y sus claves para las relaciones de PostgREST.
-- La entrega confirmada sigue siendo consultable en su URL, aunque sale del listado.
create view public.folios_entregas_sucursal_v1
with (security_invoker = true) as
select f.*, regreso.recibido_en as listo_desde, cobro.*
from public.folios f
join public.traslados regreso on regreso.folio_id = f.id
  and regreso.sucursal_id = f.sucursal_id and regreso.direccion = 'taller_a_sucursal'
  and regreso.recibido_en is not null
cross join lateral private.resumen_cobro_entrega_v1(f.id) cobro
where ((f.estado_global = 'listo_para_entregar' and f.entregado_en is null)
    or (f.estado_global = 'entregado' and f.entregado_en is not null
      and f.entregado_por_empleado_id is not null))
  and exists (select 1 from public.traslados ida
    where ida.folio_id = f.id and ida.sucursal_id = f.sucursal_id
      and ida.direccion = 'sucursal_a_taller' and ida.recibido_en is not null)
  and exists (select 1 from public.reparaciones r where r.folio_id = f.id)
  and not exists (select 1 from public.reparaciones r where r.folio_id = f.id
    and r.estado not in ('finalizada', 'rechazada_por_cliente', 'rechazada_por_tecnico'));

create function public.recibir_equipo_sucursal_v1(
  p_sucursal_id uuid, p_folio_id uuid, p_traslado_id uuid, p_nip_hash text
)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_folio public.folios%rowtype;
  v_traslado public.traslados%rowtype;
  v_empleado public.empleados%rowtype;
  v_ahora timestamptz := transaction_timestamp();
  v_filas integer;
begin
  perform 1 from public.sucursales where id = p_sucursal_id and activo for share;
  if not found then raise exception using message = 'SUCURSAL_NO_DISPONIBLE'; end if;
  select * into v_empleado from public.empleados where nip_hash = p_nip_hash and activo for share;
  if not found then raise exception using message = 'NIP_INVALIDO'; end if;
  select * into v_folio from public.folios
    where id = p_folio_id and sucursal_id = p_sucursal_id for update;
  if not found then raise exception using message = 'EQUIPO_NO_DISPONIBLE'; end if;
  perform r.id from public.reparaciones r where r.folio_id = p_folio_id order by r.id for update;
  perform t.id from public.traslados t where t.folio_id = p_folio_id order by t.id for update;
  perform 1 from public.folios_pendientes_recepcion_sucursal_v1
    where id = p_folio_id and sucursal_id = p_sucursal_id and traslado_regreso_id = p_traslado_id;
  if not found then raise exception using message = 'EQUIPO_NO_DISPONIBLE'; end if;
  select * into strict v_traslado from public.traslados where id = p_traslado_id;
  if v_traslado.enviado_en > v_ahora or v_folio.creado_en > v_ahora then
    raise exception using message = 'FECHA_NO_VALIDA';
  end if;
  update public.traslados set recibido_en = v_ahora
    where id = p_traslado_id and recibido_en is null;
  get diagnostics v_filas = row_count;
  if v_filas <> 1 then raise exception using message = 'OPERACION_INCOMPLETA'; end if;
  update public.folios set estado_global = 'listo_para_entregar' where id = p_folio_id;
  get diagnostics v_filas = row_count;
  if v_filas <> 1 then raise exception using message = 'OPERACION_INCOMPLETA'; end if;
  insert into public.auditorias_empleados (empleado_id, sucursal_id, accion, folio_id, detalle, creado_en)
  values (v_empleado.id, p_sucursal_id, 'Recibió equipo', p_folio_id,
    'Equipo recibido físicamente en ' || (select nombre from public.sucursales where id = p_sucursal_id) || '.', v_ahora);
  get diagnostics v_filas = row_count;
  if v_filas <> 1 then raise exception using message = 'OPERACION_INCOMPLETA'; end if;
  return jsonb_build_object('operation', 'receipt', 'folioId', v_folio.id,
    'folio', v_folio.folio, 'employeeName', v_empleado.nombre_completo, 'occurredAt', v_ahora);
end;
$$;

-- El bloqueo del padre serializa pagos, cambios de presupuesto y entrega.
-- La revisión evita cobrar un saldo diferente al revisado en pantalla.
create function private.operar_entrega_cliente_v1(
  p_sucursal_id uuid, p_folio_id uuid, p_nip_hash text, p_revision jsonb,
  p_operacion text, p_metodo text, p_observaciones text, p_confirmado boolean
)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_folio public.folios%rowtype;
  v_empleado public.empleados%rowtype;
  v_cobro record;
  v_ahora timestamptz := transaction_timestamp();
  v_filas integer;
  v_notas text := nullif(btrim(coalesce(p_observaciones, '')), '');
begin
  if p_operacion is null or p_operacion not in ('payment', 'delivery') then
    raise exception using message = 'DATOS_INVALIDOS';
  end if;
  perform 1 from public.sucursales where id = p_sucursal_id and activo for share;
  if not found then raise exception using message = 'SUCURSAL_NO_DISPONIBLE'; end if;
  select * into v_empleado from public.empleados where nip_hash = p_nip_hash and activo for share;
  if not found then raise exception using message = 'NIP_INVALIDO'; end if;
  select * into v_folio from public.folios
    where id = p_folio_id and sucursal_id = p_sucursal_id for update;
  if not found then raise exception using message = 'EQUIPO_NO_DISPONIBLE'; end if;
  perform r.id from public.reparaciones r where r.folio_id = p_folio_id order by r.id for update;
  perform c.id from public.cotizaciones c join public.reparaciones r on r.id = c.reparacion_id
    where r.folio_id = p_folio_id order by c.id for update of c;
  perform p.id from public.pagos p where p.folio_id = p_folio_id order by p.id for update;
  perform t.id from public.traslados t where t.folio_id = p_folio_id order by t.id for update;
  perform 1 from public.folios_entregas_sucursal_v1
    where id = p_folio_id and sucursal_id = p_sucursal_id and estado_global = 'listo_para_entregar';
  if not found then raise exception using message = 'EQUIPO_NO_DISPONIBLE'; end if;
  select * into strict v_cobro from private.resumen_cobro_entrega_v1(p_folio_id);
  if not v_cobro.precios_confirmados then
    raise exception using message = 'PRESUPUESTO_NO_CONFIRMADO';
  end if;
  if p_revision is null or jsonb_typeof(p_revision) <> 'object'
    or coalesce(p_revision->>'totalCents', '') !~ '^[0-9]{1,16}$'
    or coalesce(p_revision->>'paidCents', '') !~ '^[0-9]{1,16}$'
    or coalesce(p_revision->>'balanceCents', '') !~ '^[0-9]{1,16}$'
    or coalesce(p_revision->>'updatedAt', '') = '' then
    raise exception using message = 'REVISION_DESACTUALIZADA';
  end if;
  if (p_revision->>'updatedAt')::timestamptz is distinct from v_folio.actualizado_en
    or (p_revision->>'totalCents')::bigint <> v_cobro.total_centavos
    or (p_revision->>'paidCents')::bigint <> v_cobro.pagado_centavos
    or (p_revision->>'balanceCents')::bigint <> v_cobro.saldo_centavos then
    raise exception using message = 'REVISION_DESACTUALIZADA';
  end if;
  if v_folio.creado_en > v_ahora then raise exception using message = 'FECHA_NO_VALIDA'; end if;
  if p_operacion = 'payment' then
    if p_metodo is null or p_metodo not in ('efectivo', 'tarjeta', 'transferencia') then
      raise exception using message = 'DATOS_INVALIDOS';
    end if;
    if v_cobro.saldo_centavos <= 0 then raise exception using message = 'YA_LIQUIDADO'; end if;
    if exists (select 1 from public.pagos where folio_id = p_folio_id and tipo_pago = 'liquidacion') then
      raise exception using message = 'LIQUIDACION_EXISTENTE';
    end if;
    if v_cobro.saldo_centavos > 999999999999 then
      raise exception using message = 'IMPORTE_NO_VALIDO';
    end if;
    insert into public.pagos (folio_id, registrado_por_empleado_id, tipo_pago, monto, metodo_pago, creado_en)
    values (p_folio_id, v_empleado.id, 'liquidacion', v_cobro.saldo_centavos::numeric / 100,
      p_metodo::public.metodo_pago, v_ahora);
    get diagnostics v_filas = row_count;
    if v_filas <> 1 then raise exception using message = 'OPERACION_INCOMPLETA'; end if;
    update public.folios set actualizado_en = v_ahora where id = p_folio_id;
    get diagnostics v_filas = row_count;
    if v_filas <> 1 then raise exception using message = 'OPERACION_INCOMPLETA'; end if;
    insert into public.auditorias_empleados (empleado_id, sucursal_id, accion, folio_id, detalle, creado_en)
    values (v_empleado.id, p_sucursal_id, 'Registró liquidación', p_folio_id,
      'Liquidación registrada por $' || to_char(v_cobro.saldo_centavos::numeric / 100, 'FM9999999990.00') || ' MXN.', v_ahora);
  else
    if p_confirmado is distinct from true then raise exception using message = 'CONFIRMACION_REQUERIDA'; end if;
    if coalesce(char_length(v_notas), 0) > 1000 then raise exception using message = 'NOTAS_DEMASIADO_LARGAS'; end if;
    if v_cobro.saldo_centavos > 0 then raise exception using message = 'SALDO_PENDIENTE'; end if;
    update public.folios set estado_global = 'entregado', entregado_en = v_ahora,
      entregado_por_empleado_id = v_empleado.id, observaciones_entrega = v_notas
    where id = p_folio_id and entregado_en is null;
    get diagnostics v_filas = row_count;
    if v_filas <> 1 then raise exception using message = 'OPERACION_INCOMPLETA'; end if;
    insert into public.auditorias_empleados (empleado_id, sucursal_id, accion, folio_id, detalle, creado_en)
    values (v_empleado.id, p_sucursal_id, 'Entregó equipo', p_folio_id, 'Equipo entregado al cliente.', v_ahora);
  end if;
  get diagnostics v_filas = row_count;
  if v_filas <> 1 then raise exception using message = 'OPERACION_INCOMPLETA'; end if;
  return jsonb_build_object('operation', p_operacion, 'folioId', v_folio.id,
    'folio', v_folio.folio, 'employeeName', v_empleado.nombre_completo, 'occurredAt', v_ahora,
    'amountCents', case when p_operacion = 'payment' then v_cobro.saldo_centavos else 0 end);
end;
$$;

create function public.registrar_liquidacion_folio_v1(
  p_sucursal_id uuid, p_folio_id uuid, p_nip_hash text, p_revision jsonb, p_metodo_pago text
)
returns jsonb language sql security invoker set search_path = ''
as $$ select private.operar_entrega_cliente_v1(p_sucursal_id, p_folio_id, p_nip_hash,
  p_revision, 'payment', p_metodo_pago, null, false); $$;

create function public.entregar_equipo_cliente_v1(
  p_sucursal_id uuid, p_folio_id uuid, p_nip_hash text, p_revision jsonb,
  p_observaciones text, p_confirmado boolean
)
returns jsonb language sql security invoker set search_path = ''
as $$ select private.operar_entrega_cliente_v1(p_sucursal_id, p_folio_id, p_nip_hash,
  p_revision, 'delivery', null, p_observaciones, p_confirmado); $$;

revoke all on function private.resumen_cobro_entrega_v1(uuid) from public, anon, authenticated;
revoke all on function private.operar_entrega_cliente_v1(uuid, uuid, text, jsonb, text, text, text, boolean) from public, anon, authenticated;
revoke all on function public.recibir_equipo_sucursal_v1(uuid, uuid, uuid, text) from public, anon, authenticated;
revoke all on function public.registrar_liquidacion_folio_v1(uuid, uuid, text, jsonb, text) from public, anon, authenticated;
revoke all on function public.entregar_equipo_cliente_v1(uuid, uuid, text, jsonb, text, boolean) from public, anon, authenticated;
revoke all on public.folios_pendientes_recepcion_sucursal_v1, public.folios_entregas_sucursal_v1 from public, anon, authenticated;
grant execute on function private.resumen_cobro_entrega_v1(uuid) to service_role;
grant execute on function private.operar_entrega_cliente_v1(uuid, uuid, text, jsonb, text, text, text, boolean) to service_role;
grant execute on function public.recibir_equipo_sucursal_v1(uuid, uuid, uuid, text) to service_role;
grant execute on function public.registrar_liquidacion_folio_v1(uuid, uuid, text, jsonb, text) to service_role;
grant execute on function public.entregar_equipo_cliente_v1(uuid, uuid, text, jsonb, text, boolean) to service_role;
grant select on public.folios_pendientes_recepcion_sucursal_v1, public.folios_entregas_sucursal_v1 to service_role;

comment on view public.folios_entregas_sucursal_v1 is
  'Equipos recibidos de regreso: cobro final confirmado, pagos y estado de entrega. Solo servidor.';
notify pgrst, 'reload schema';
