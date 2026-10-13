begin;

create or replace function public.registrar_respuesta_cotizacion_v1(
  p_sucursal_id uuid,
  p_folio_id uuid,
  p_reparacion_id uuid,
  p_cotizacion_id uuid,
  p_nip_hash text,
  p_objetivo text,
  p_respuesta text,
  p_revision jsonb,
  p_accion_auditoria text
)
returns jsonb
language plpgsql
security invoker
set search_path = ''
set lock_timeout = '5s'
as $$
declare
  v_empleado_id uuid;
  v_folio public.folios%rowtype;
  v_reparacion public.reparaciones%rowtype;
  v_cotizacion public.cotizaciones%rowtype;

  v_refacciones_cents numeric;
  v_honorarios_cents numeric;
  v_creada_en timestamptz;
  v_adicional_cents numeric;
  v_recotizada_en timestamptz;

  v_en_taller boolean;
  v_hay_esperando boolean;
  v_todas_terminales boolean;
  v_todas_rechazadas boolean;

  v_estado_reparacion public.estado_reparacion;
  v_estado_global public.estado_global_folio;
  v_respuesta public.estado_respuesta_cotizacion;

  v_importe numeric;
  v_detalle text;
  v_now timestamptz;
begin
  -- Datos permitidos y revisión del presupuesto mostrado.

  if p_sucursal_id is null
    or p_folio_id is null
    or p_reparacion_id is null
    or p_cotizacion_id is null
    or p_nip_hash is null
    or p_nip_hash !~ '^[0-9a-f]{64}$'
    or p_objetivo is null
    or p_objetivo not in ('quotation', 'requote')
    or p_respuesta is null
    or p_respuesta not in ('autorizada', 'rechazada')
    or p_accion_auditoria is null
    or pg_catalog.btrim(p_accion_auditoria) = ''
    or p_revision is null
    or pg_catalog.jsonb_typeof(p_revision) <> 'object'
  then
    raise exception 'MF_INVALID_REQUEST';
  end if;

  if not (
    p_revision ?& array[
      'partsCents',
      'laborCents',
      'quotedAt',
      'extraCents',
      'extraReason',
      'extraQuotedAt'
    ]
  )
    or pg_catalog.jsonb_typeof(
      p_revision -> 'partsCents'
    ) <> 'number'
    or pg_catalog.jsonb_typeof(
      p_revision -> 'laborCents'
    ) <> 'number'
    or pg_catalog.jsonb_typeof(
      p_revision -> 'quotedAt'
    ) <> 'string'
    or pg_catalog.jsonb_typeof(
      p_revision -> 'extraCents'
    ) not in ('number', 'null')
    or pg_catalog.jsonb_typeof(
      p_revision -> 'extraReason'
    ) not in ('string', 'null')
    or pg_catalog.jsonb_typeof(
      p_revision -> 'extraQuotedAt'
    ) not in ('string', 'null')
  then
    raise exception 'MF_INVALID_REQUEST';
  end if;

  begin
    v_refacciones_cents :=
      (p_revision ->> 'partsCents')::numeric;

    v_honorarios_cents :=
      (p_revision ->> 'laborCents')::numeric;

    v_creada_en :=
      (p_revision ->> 'quotedAt')::timestamptz;

    v_adicional_cents :=
      (p_revision ->> 'extraCents')::numeric;

    v_recotizada_en :=
      (p_revision ->> 'extraQuotedAt')::timestamptz;
  exception
    when invalid_text_representation
      or invalid_datetime_format
      or datetime_field_overflow
      or numeric_value_out_of_range
    then
      raise exception 'MF_INVALID_REQUEST';
  end;

  -- Sucursal activa y empleado identificado mediante su NIP.

  perform 1
  from public.sucursales
  where id = p_sucursal_id
    and activo
  for share;

  if not found then
    raise exception 'MF_BRANCH_INVALID';
  end if;

  select id
  into v_empleado_id
  from public.empleados
  where nip_hash = p_nip_hash
    and activo
  for share;

  if not found then
    raise exception 'MF_EMPLOYEE_INVALID';
  end if;

  -- Bloqueo del folio antes de sus reparaciones y cotizaciones.
  -- Las futuras operaciones del taller deben seguir este orden.

  select *
  into v_folio
  from public.folios
  where id = p_folio_id
    and sucursal_id = p_sucursal_id
  for update;

  if not found then
    raise exception 'MF_RECORD_NOT_FOUND';
  end if;

  if v_folio.entregado_en is not null
    or v_folio.estado_global in (
      'en_transito',
      'finalizado',
      'listo_para_entregar',
      'entregado'
    )
  then
    raise exception 'MF_FOLIO_NOT_AVAILABLE';
  end if;

  perform r.id
  from public.reparaciones as r
  where r.folio_id = p_folio_id
  order by r.id
  for update;

  perform c.id
  from public.cotizaciones as c
  join public.reparaciones as r
    on r.id = c.reparacion_id
  where r.folio_id = p_folio_id
  order by c.id
  for update of c;

  select *
  into v_reparacion
  from public.reparaciones
  where id = p_reparacion_id
    and folio_id = p_folio_id;

  if not found then
    raise exception 'MF_RECORD_NOT_FOUND';
  end if;

  select *
  into v_cotizacion
  from public.cotizaciones
  where id = p_cotizacion_id
    and reparacion_id = p_reparacion_id;

  if not found then
    raise exception 'MF_RECORD_NOT_FOUND';
  end if;

  -- Todas las reparaciones deben tener cotización técnica.

  if exists (
    select 1
    from public.reparaciones as r
    where r.folio_id = p_folio_id
      and not exists (
        select 1
        from public.cotizaciones as c
        where c.reparacion_id = r.id
      )
  ) then
    raise exception 'MF_QUOTATION_INCOMPLETE';
  end if;

  -- Identificar qué respuesta está pendiente.

  if p_objetivo = 'quotation' then
    if v_cotizacion.estado_cotizacion <> 'pendiente'
      or v_cotizacion.respondido_en is not null
    then
      raise exception 'MF_ALREADY_RESPONDED';
    end if;

    if v_cotizacion.monto_recotizacion is not null then
      raise exception 'MF_INVALID_REPAIR_STATE';
    end if;
  else
    if v_cotizacion.estado_cotizacion <> 'autorizada'
      or v_cotizacion.monto_recotizacion is null
      or v_cotizacion.estado_recotizacion is null
    then
      raise exception 'MF_INVALID_REPAIR_STATE';
    end if;

    if v_cotizacion.estado_recotizacion <> 'pendiente'
      or v_cotizacion.recotizacion_respondida_en is not null
    then
      raise exception 'MF_ALREADY_RESPONDED';
    end if;
  end if;

  if v_reparacion.estado <> 'esperando_cliente' then
    raise exception 'MF_INVALID_REPAIR_STATE';
  end if;

  -- Impedir confirmar un presupuesto que cambió desde que se mostró.

  if (v_cotizacion.monto_refacciones * 100)
      is distinct from v_refacciones_cents
    or (v_cotizacion.monto_honorarios * 100)
      is distinct from v_honorarios_cents
    or v_cotizacion.creado_en
      is distinct from v_creada_en
    or (v_cotizacion.monto_recotizacion * 100)
      is distinct from v_adicional_cents
    or v_cotizacion.motivo_recotizacion
      is distinct from (p_revision ->> 'extraReason')
    or v_cotizacion.recotizado_en
      is distinct from v_recotizada_en
  then
    raise exception 'MF_STALE_QUOTATION';
  end if;

  -- Comprobar ubicación y movimientos pendientes.

  perform t.id
  from public.traslados as t
  where t.folio_id = p_folio_id
  order by t.id
  for share;

  if exists (
    select 1
    from public.traslados as t
    where t.folio_id = p_folio_id
      and t.recibido_en is null
  ) then
    raise exception 'MF_FOLIO_NOT_AVAILABLE';
  end if;

  v_en_taller := exists (
    select 1
    from public.traslados as t
    where t.folio_id = p_folio_id
      and t.direccion = 'sucursal_a_taller'
      and t.recibido_en is not null
  ) and not exists (
    select 1
    from public.traslados as t
    where t.folio_id = p_folio_id
      and t.direccion = 'taller_a_sucursal'
      and t.recibido_en is not null
  );

  if p_objetivo = 'requote'
    and not v_en_taller
  then
    raise exception 'MF_REQUOTE_OUTSIDE_WORKSHOP';
  end if;

  -- Registrar la respuesta.

  v_now := pg_catalog.clock_timestamp();

  v_respuesta :=
    p_respuesta::public.estado_respuesta_cotizacion;

  v_estado_reparacion := case
    when p_respuesta = 'autorizada'
      then 'autorizada'::public.estado_reparacion
    else 'rechazada_por_cliente'::public.estado_reparacion
  end;

  if p_objetivo = 'quotation' then
    update public.cotizaciones
    set
      estado_cotizacion = v_respuesta,
      respondido_en = v_now
    where id = p_cotizacion_id;

    v_importe :=
      v_cotizacion.monto_refacciones
      + v_cotizacion.monto_honorarios;
  else
    update public.cotizaciones
    set
      estado_recotizacion = v_respuesta,
      recotizacion_respondida_en = v_now
    where id = p_cotizacion_id;

    v_importe := v_cotizacion.monto_recotizacion;
  end if;

  update public.reparaciones
  set estado = v_estado_reparacion
  where id = p_reparacion_id;

  -- Actualizar el estado global según todos los subfolios.

  select
    pg_catalog.bool_or(
      r.estado = 'esperando_cliente'
    ),
    pg_catalog.bool_and(
      r.estado in (
        'finalizada',
        'rechazada_por_cliente',
        'rechazada_por_tecnico'
      )
    ),
    pg_catalog.bool_and(
      r.estado in (
        'rechazada_por_cliente',
        'rechazada_por_tecnico'
      )
    )
  into
    v_hay_esperando,
    v_todas_terminales,
    v_todas_rechazadas
  from public.reparaciones as r
  where r.folio_id = p_folio_id;

  if v_hay_esperando then
    v_estado_global := 'esperando_cliente';

  elsif v_todas_terminales then
    if v_todas_rechazadas
      and not exists (
        select 1
        from public.traslados as t
        where t.folio_id = p_folio_id
      )
    then
      v_estado_global := 'listo_para_entregar';
    else
      v_estado_global := 'finalizado';
    end if;

  elsif v_en_taller then
    v_estado_global := 'en_reparacion';

  else
    v_estado_global := 'en_sucursal';
  end if;

  update public.folios
  set estado_global = v_estado_global
  where id = p_folio_id;

  -- Una auditoría por respuesta registrada.
  -- El servidor seleccionará el código del catálogo existente.

  v_detalle := pg_catalog.format(
    'Respuesta del cliente: %s. %s de %s. Importe: %s MXN.',
    p_respuesta,
    case
      when p_objetivo = 'quotation'
        then 'Cotización inicial'
      else 'Adicional de recotización'
    end,
    v_reparacion.subfolio,
    v_importe
  );

  insert into public.auditorias_empleados (
    empleado_id,
    sucursal_id,
    accion,
    folio_id,
    reparacion_id,
    detalle,
    creado_en
  )
  values (
    v_empleado_id,
    p_sucursal_id,
    p_accion_auditoria,
    p_folio_id,
    p_reparacion_id,
    v_detalle,
    v_now
  );

  return pg_catalog.jsonb_build_object(
    'folioId', p_folio_id,
    'repairId', p_reparacion_id,
    'target', p_objetivo,
    'response', p_respuesta,
    'repairState', v_estado_reparacion,
    'globalState', v_estado_global
  );
end;
$$;

revoke all
on function public.registrar_respuesta_cotizacion_v1(
  uuid, uuid, uuid, uuid, text, text, text, jsonb, text
)
from public, anon, authenticated;

grant execute
on function public.registrar_respuesta_cotizacion_v1(
  uuid, uuid, uuid, uuid, text, text, text, jsonb, text
)
to service_role;

notify pgrst, 'reload schema';

commit;