-- MarcelFix · 007. Desglose, autorización y rechazo completo.
begin;
set local lock_timeout = '5s';
-- No se inventa un reparto de adicionales históricos. Hasta poder generar la
-- columna, los nuevos adicionales se calculan de forma equivalente por trigger.
create function private.sumar_adicional_v1() returns trigger
language plpgsql set search_path = '' as $$
begin
  if tg_op='UPDATE' and old.monto_recotizacion is not null then
    if (old.monto_recotizacion,old.monto_refacciones_adicionales,old.monto_honorarios_adicionales)
       is distinct from (new.monto_recotizacion,new.monto_refacciones_adicionales,new.monto_honorarios_adicionales)
      then raise exception 'MF_RECOTIZACION_INMUTABLE'; end if;
    return new;
  end if;
  if new.monto_recotizacion is not null then
    if tg_op='UPDATE' and new.monto_honorarios_adicionales is null
       and new.monto_refacciones_adicionales is null and private.admite_version_previa_v1() then
      return new;
    end if;
    raise exception 'MF_USAR_DESGLOSE';
  end if;
  new.monto_recotizacion:=new.monto_refacciones_adicionales+new.monto_honorarios_adicionales;
  return new;
end;
$$;
revoke all on function private.sumar_adicional_v1 from public,anon,authenticated,service_role;
create trigger trg_sumar_adicional before insert or update on public.cotizaciones
  for each row execute function private.sumar_adicional_v1();
-- La versión anterior queda sin permisos directos. Solo la función de
-- transición puede usarla antes de la activación y dentro de su transacción.
alter function public.actualizar_reparacion_taller_v1 set schema private;
alter function private.actualizar_reparacion_taller_v1 rename to previa_actualizar_reparacion_taller_v1;
revoke all on function private.previa_actualizar_reparacion_taller_v1 from public, anon, authenticated, service_role;

create or replace function private.actualizar_reparacion_taller_v1(
  p_folio_id uuid,
  p_reparacion_id uuid,
  p_revision timestamptz,
  p_operacion text,
  p_datos jsonb,
  p_nip_hash text
) returns jsonb
language plpgsql security definer
set search_path = '' set lock_timeout = '5s'
as $$
declare
  v_sucursal_id uuid;
  v_folio public.folios%rowtype;
  v_reparacion public.reparaciones%rowtype;
  v_cotizacion public.cotizaciones%rowtype;
  v_tecnico public.tecnicos%rowtype;
  v_foto public.fotografias%rowtype;
  v_tiene_cotizacion boolean;
  v_requiere_nip boolean;
  v_now timestamptz;
  v_estado public.estado_reparacion;
  v_global public.estado_global_folio;
  v_actualizado_en timestamptz;
  v_refacciones numeric;
  v_honorarios numeric;
  v_adicional numeric;
  v_delta numeric;
  v_auto boolean;
  v_texto text;
  v_accion text;
  v_detalle text;
  v_foto_id uuid;
  v_ruta text;
  v_ruta_eliminada text;
  v_orden integer;
  v_rows integer;
begin
  if (p_operacion<>'recotizar' or p_datos ? 'extraCents') and private.admite_version_previa_v1() then
    return private.previa_actualizar_reparacion_taller_v1(
      p_folio_id, p_reparacion_id, p_revision, p_operacion, p_datos, p_nip_hash);
  end if;
  if p_folio_id is null or p_reparacion_id is null or p_revision is null
    or p_operacion is null or p_operacion not in (
      'iniciar', 'diagnostico', 'cotizar', 'recotizar', 'finalizar', 'rechazar', 'agregar_foto', 'eliminar_foto'
    ) or p_datos is null or jsonb_typeof(p_datos) <> 'object' then
    raise exception using message = 'MF_INVALID_REQUEST';
  end if;

  v_requiere_nip := p_operacion in ('cotizar', 'recotizar', 'finalizar', 'rechazar');
  select f.sucursal_id into v_sucursal_id from public.folios f where f.id = p_folio_id;
  if not found then raise exception using message = 'MF_RECORD_NOT_FOUND'; end if;

  perform s.id from public.sucursales s where s.id = v_sucursal_id for share;
  if not found then raise exception using message = 'MF_RECORD_NOT_FOUND'; end if;

  if v_requiere_nip then
    if p_nip_hash is null or p_nip_hash !~ '^[0-9a-f]{64}$' then
      raise exception using message = 'MF_INVALID_REQUEST';
    end if;
    select t.* into v_tecnico from public.tecnicos t
    where t.nip_hash = p_nip_hash and t.activo for share;
    if not found then raise exception using message = 'MF_TECHNICIAN_INVALID'; end if;
  end if;

  select f.* into v_folio from public.folios f where f.id = p_folio_id for update;
  if not found then raise exception using message = 'MF_RECORD_NOT_FOUND'; end if;
  if v_folio.sucursal_id <> v_sucursal_id or v_folio.entregado_en is not null then
    raise exception using message = 'MF_FOLIO_NOT_AVAILABLE';
  end if;

  perform r.id from public.reparaciones r where r.folio_id = p_folio_id order by r.id for update;
  select r.* into v_reparacion from public.reparaciones r
  where r.id = p_reparacion_id and r.folio_id = p_folio_id;
  if not found then raise exception using message = 'MF_RECORD_NOT_FOUND'; end if;

  perform c.id from public.cotizaciones c
  join public.reparaciones r on r.id = c.reparacion_id
  where r.folio_id = p_folio_id order by c.id for update of c;
  select c.* into v_cotizacion from public.cotizaciones c where c.reparacion_id = p_reparacion_id;
  v_tiene_cotizacion := found;
  perform f.id from public.fotografias f where f.reparacion_id = p_reparacion_id order by f.id for update;
  perform t.id from public.traslados t where t.folio_id = p_folio_id order by t.id for share;

  if not exists (
    select 1 from public.traslados t where t.folio_id = p_folio_id
    and t.direccion = 'sucursal_a_taller' and t.recibido_en is not null
  ) or exists (
    select 1 from public.traslados t where t.folio_id = p_folio_id and t.direccion = 'taller_a_sucursal'
  ) then raise exception using message = 'MF_FOLIO_NOT_AVAILABLE'; end if;

  if v_reparacion.actualizado_en is distinct from p_revision then
    raise exception using message = 'MF_STALE_REPAIR';
  end if;

  if (p_operacion = 'iniciar' and v_reparacion.estado <> 'autorizada')
    or (p_operacion = 'cotizar' and v_reparacion.estado <> 'pendiente_cotizacion')
    or (p_operacion not in ('iniciar', 'cotizar') and v_reparacion.estado <> 'en_reparacion') then
    raise exception using message = 'MF_INVALID_REPAIR_STATE';
  end if;

  if p_operacion in ('iniciar', 'recotizar', 'finalizar', 'rechazar') and (
    not v_tiene_cotizacion or v_cotizacion.estado_cotizacion <> 'autorizada'
    or (v_cotizacion.estado_recotizacion is not null and v_cotizacion.estado_recotizacion <> 'autorizada')
  ) then raise exception using message = 'MF_INVALID_QUOTATION_STATE'; end if;

  v_now := clock_timestamp();
  v_estado := v_reparacion.estado;

  if p_operacion = 'iniciar' then
    v_estado := 'en_reparacion';

  elsif p_operacion = 'diagnostico' then
    if jsonb_typeof(p_datos -> 'diagnosis') is distinct from 'string'
      or char_length(p_datos ->> 'diagnosis') > 10000 then
      raise exception using message = 'MF_INVALID_REQUEST';
    end if;
    v_texto := p_datos ->> 'diagnosis';

  elsif p_operacion = 'cotizar' then
    if v_tiene_cotizacion then raise exception using message = 'MF_QUOTATION_ALREADY_EXISTS'; end if;
    if jsonb_typeof(p_datos -> 'partsCents') is distinct from 'number'
      or jsonb_typeof(p_datos -> 'laborCents') is distinct from 'number' then
      raise exception using message = 'MF_INVALID_REQUEST';
    end if;
    v_refacciones := (p_datos ->> 'partsCents')::numeric;
    v_honorarios := (p_datos ->> 'laborCents')::numeric;
    if v_refacciones < 0 or v_honorarios < 0 or v_refacciones <> trunc(v_refacciones)
      or v_honorarios <> trunc(v_honorarios) or v_refacciones > 999999999999
      or v_honorarios > 999999999999 or v_refacciones + v_honorarios <= 0 then
      raise exception using message = 'MF_INVALID_REQUEST';
    end if;
    insert into public.cotizaciones (
      reparacion_id, cotizada_por_tecnico_id, monto_refacciones, monto_honorarios,
      estado_cotizacion, creado_en
    ) values (p_reparacion_id, v_tecnico.id, v_refacciones / 100, v_honorarios / 100, 'pendiente', v_now);
    get diagnostics v_rows = row_count;
    if v_rows <> 1 then raise exception using message = 'MF_TRANSACTION_FAILED'; end if;
    v_estado := 'esperando_cliente';
    if exists(select 1 from private.cotizaciones_comerciales where reparacion_id=p_reparacion_id) then
      perform private.registrar_cotizacion_comercial_v1(p_reparacion_id);
    else
      perform private.registrar_cotizacion_comercial_v1(p_reparacion_id,
        private.resolver_regla_ganancia_v1(v_reparacion.tipo_reparacion_id,v_folio.modelo_catalogo_id));
    end if;
    v_accion := 'COTIZO_REPARACION';
    v_detalle := format('Cotizó %s. Refacciones: %s MXN. Honorarios: %s MXN.',
      v_reparacion.subfolio, v_refacciones / 100, v_honorarios / 100);

  elsif p_operacion = 'recotizar' then
    if v_cotizacion.monto_recotizacion is not null then
      raise exception using message = 'MF_REQUOTE_ALREADY_EXISTS';
    end if;
    if jsonb_typeof(p_datos->'extraPartsCents') is distinct from 'number'
      or jsonb_typeof(p_datos->'extraLaborCents') is distinct from 'number'
      or jsonb_typeof(p_datos->'sameScope') is distinct from 'boolean'
      or jsonb_typeof(p_datos->'reason') is distinct from 'string' then
      raise exception 'MF_INVALID_REQUEST';
    end if;
    v_refacciones := (p_datos->>'extraPartsCents')::numeric;
    v_honorarios := (p_datos->>'extraLaborCents')::numeric;
    v_adicional := v_refacciones+v_honorarios;
    v_texto := btrim(p_datos->>'reason');
    if v_refacciones<0 or v_honorarios<0 or v_adicional not between 1 and 999999999999
      or v_refacciones<>trunc(v_refacciones) or v_honorarios<>trunc(v_honorarios)
      or v_texto='' or char_length(v_texto)>5000 then raise exception 'MF_INVALID_REQUEST'; end if;
    if exists(select 1 from private.cotizaciones_comerciales where reparacion_id=p_reparacion_id) then
      v_delta:=private.recalcular_precio_comercial_v1(p_reparacion_id,v_refacciones/100,v_honorarios/100);
    else
      -- Comprueba que se trate de una reparación anterior al motor.
      perform 1 from private.precios_reparacion_v1(p_reparacion_id);
      v_delta:=v_adicional/100;
    end if;
    v_auto:=v_delta=0 and (p_datos->>'sameScope')::boolean;
    update public.cotizaciones set monto_refacciones_adicionales=v_refacciones/100,
      monto_honorarios_adicionales=v_honorarios/100, motivo_recotizacion=v_texto,
      estado_recotizacion=(case when v_auto then 'autorizada' else 'pendiente' end)::public.estado_respuesta_cotizacion,
      recotizado_en=v_now, recotizada_por_tecnico_id=v_tecnico.id,
      recotizacion_respondida_en=case when v_auto then v_now end
    where id=v_cotizacion.id;
    if not found then raise exception 'MF_TRANSACTION_FAILED'; end if;
    v_estado:=(case when v_auto then 'en_reparacion' else 'esperando_cliente' end)::public.estado_reparacion;
    v_accion := 'RECOTIZO_REPARACION';
    v_detalle := format('Recotizó %s. Adicional %s MXN. Mismo alcance %s. Motivo %s',
      v_reparacion.subfolio, v_adicional/100, case when (p_datos->>'sameScope')::boolean then 'sí' else 'sin confirmar' end, v_texto);

  elsif p_operacion = 'finalizar' then
    v_estado := 'finalizada';
    v_accion := 'FINALIZO_REPARACION';
    v_detalle := format('Finalizó la reparación %s.', v_reparacion.subfolio);

  elsif p_operacion = 'rechazar' then
    if jsonb_typeof(p_datos -> 'reason') is distinct from 'string' then
      raise exception using message = 'MF_INVALID_REQUEST';
    end if;
    v_texto := btrim(p_datos ->> 'reason');
    if v_texto = '' or char_length(v_texto) > 5000 then
      raise exception using message = 'MF_INVALID_REQUEST';
    end if;
    v_estado := 'rechazada_por_tecnico';
    v_accion := 'CANCELO_REPARACION';
    v_detalle := format('Rechazó la reparación %s. Motivo: %s', v_reparacion.subfolio, v_texto);

  elsif p_operacion = 'agregar_foto' then
    if jsonb_typeof(p_datos -> 'photoId') is distinct from 'string'
      or jsonb_typeof(p_datos -> 'path') is distinct from 'string' then
      raise exception using message = 'MF_INVALID_REQUEST';
    end if;
    begin v_foto_id := (p_datos ->> 'photoId')::uuid;
    exception when invalid_text_representation then raise exception using message = 'MF_INVALID_REQUEST'; end;
    v_ruta := p_datos ->> 'path';
    if v_ruta not in (
      format('reparaciones/%s/%s/%s/%s.jpg', v_sucursal_id, p_folio_id, p_reparacion_id, v_foto_id),
      format('reparaciones/%s/%s/%s/%s.png', v_sucursal_id, p_folio_id, p_reparacion_id, v_foto_id),
      format('reparaciones/%s/%s/%s/%s.webp', v_sucursal_id, p_folio_id, p_reparacion_id, v_foto_id)
    ) then raise exception using message = 'MF_INVALID_PHOTO'; end if;
    select n into v_orden from generate_series(1, 4) n
    where not exists (select 1 from public.fotografias f where f.reparacion_id = p_reparacion_id and f.orden = n)
    order by n limit 1;
    if v_orden is null or (select count(*) from public.fotografias f where f.reparacion_id = p_reparacion_id) >= 4 then
      raise exception using message = 'MF_PHOTO_LIMIT';
    end if;
    insert into public.fotografias(id, folio_id, reparacion_id, ruta_storage, orden, creado_en)
    values(v_foto_id, null, p_reparacion_id, v_ruta, v_orden, v_now);
    get diagnostics v_rows = row_count;
    if v_rows <> 1 then raise exception using message = 'MF_TRANSACTION_FAILED'; end if;

  elsif p_operacion = 'eliminar_foto' then
    if jsonb_typeof(p_datos -> 'photoId') is distinct from 'string' then
      raise exception using message = 'MF_INVALID_REQUEST';
    end if;
    begin v_foto_id := (p_datos ->> 'photoId')::uuid;
    exception when invalid_text_representation then raise exception using message = 'MF_INVALID_REQUEST'; end;
    select f.* into v_foto from public.fotografias f
    where f.id = v_foto_id and f.reparacion_id = p_reparacion_id and f.folio_id is null;
    if not found then raise exception using message = 'MF_PHOTO_NOT_FOUND'; end if;
    -- Solo se eliminan archivos de evidencia creados por este flujo del taller.
    if v_foto.ruta_storage not in (
      format('reparaciones/%s/%s/%s/%s.jpg', v_sucursal_id, p_folio_id, p_reparacion_id, v_foto.id),
      format('reparaciones/%s/%s/%s/%s.png', v_sucursal_id, p_folio_id, p_reparacion_id, v_foto.id),
      format('reparaciones/%s/%s/%s/%s.webp', v_sucursal_id, p_folio_id, p_reparacion_id, v_foto.id)
    ) then raise exception using message = 'MF_INVALID_PHOTO'; end if;
    v_ruta_eliminada := v_foto.ruta_storage;
    delete from public.fotografias where id = v_foto.id;
    get diagnostics v_rows = row_count;
    if v_rows <> 1 then raise exception using message = 'MF_TRANSACTION_FAILED'; end if;
  end if;

  update public.reparaciones set estado = v_estado, actualizado_en = v_now,
    diagnostico = case when p_operacion = 'diagnostico'
      then case when btrim(v_texto) = '' then null else v_texto end
      else diagnostico end
  where id = p_reparacion_id
  returning actualizado_en into v_actualizado_en;
  get diagnostics v_rows = row_count;
  if v_rows <> 1 then raise exception using message = 'MF_TRANSACTION_FAILED'; end if;

  v_global := private.estado_global_taller_v1(p_folio_id);
  update public.folios set estado_global = v_global where id = p_folio_id;
  get diagnostics v_rows = row_count;
  if v_rows <> 1 then raise exception using message = 'MF_TRANSACTION_FAILED'; end if;

  if v_accion is not null then
    insert into public.auditorias_tecnicos(tecnico_id, sucursal_id, accion, folio_id, reparacion_id, detalle, creado_en)
    values(v_tecnico.id, v_sucursal_id, v_accion, p_folio_id, p_reparacion_id, v_detalle, v_now);
    get diagnostics v_rows = row_count;
    if v_rows <> 1 then raise exception using message = 'MF_TRANSACTION_FAILED'; end if;
  end if;

  return jsonb_build_object(
    'folioId', p_folio_id, 'repairId', p_reparacion_id, 'operation', p_operacion,
    'repairState', v_estado, 'globalState', v_global, 'updatedAt', v_actualizado_en,
    'technicianName', case when v_requiere_nip then v_tecnico.nombre_completo else null end,
    'removedPath', v_ruta_eliminada, 'photoId', v_foto_id
  );
end;
$$;
revoke all on function private.actualizar_reparacion_taller_v1 from public, anon, authenticated;
grant execute on function private.actualizar_reparacion_taller_v1 to service_role;
create or replace function public.actualizar_reparacion_taller_v1(
  p_folio_id uuid,
  p_reparacion_id uuid,
  p_revision timestamptz,
  p_operacion text,
  p_datos jsonb,
  p_nip_hash text
) returns jsonb
language sql security invoker set search_path = '' as $$
  select private.actualizar_reparacion_taller_v1(p_folio_id, p_reparacion_id, p_revision, p_operacion, p_datos, p_nip_hash);
$$;
revoke all on function public.actualizar_reparacion_taller_v1 from public, anon, authenticated;
grant execute on function public.actualizar_reparacion_taller_v1 to service_role;
-- La versión anterior queda sin permisos directos. Solo la función de
-- transición puede usarla antes de la activación y dentro de su transacción.
alter function public.registrar_respuesta_cotizacion_v1 set schema private;
alter function private.registrar_respuesta_cotizacion_v1 rename to previa_registrar_respuesta_cotizacion_v1;
revoke all on function private.previa_registrar_respuesta_cotizacion_v1 from public, anon, authenticated, service_role;

create or replace function private.registrar_respuesta_cotizacion_v1(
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
security definer
set search_path = ''
set lock_timeout = '5s'
as $$
declare
  v_empleado_id uuid;
  v_folio public.folios%rowtype;
  v_reparacion public.reparaciones%rowtype;
  v_cotizacion public.cotizaciones%rowtype;
  v_venta numeric;
  v_extra numeric;
  v_precio_cents numeric;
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
  if (p_revision ?& array['partsCents','laborCents']) and private.admite_version_previa_v1() then
    return private.previa_registrar_respuesta_cotizacion_v1(
      p_sucursal_id, p_folio_id, p_reparacion_id, p_cotizacion_id, p_nip_hash, p_objetivo, p_respuesta, p_revision, p_accion_auditoria);
  end if;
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

  if not (p_revision ?& array[
    'priceCents', 'quotedAt',
    'extraCents', 'extraReason', 'extraQuotedAt'
  ])
    or pg_catalog.jsonb_typeof(p_revision -> 'priceCents') <> 'number'
    or pg_catalog.jsonb_typeof(p_revision -> 'quotedAt') <> 'string'
    or pg_catalog.jsonb_typeof(p_revision -> 'extraCents') not in ('number', 'null')
    or pg_catalog.jsonb_typeof(p_revision -> 'extraReason') not in ('string', 'null')
    or pg_catalog.jsonb_typeof(p_revision -> 'extraQuotedAt') not in ('string', 'null')
  then
    raise exception 'MF_INVALID_REQUEST';
  end if;

  begin
    v_precio_cents := (p_revision ->> 'priceCents')::numeric;
    v_creada_en := (p_revision ->> 'quotedAt')::timestamptz;
    v_adicional_cents := (p_revision ->> 'extraCents')::numeric;
    v_recotizada_en := (p_revision ->> 'extraQuotedAt')::timestamptz;
  exception
    when invalid_text_representation
      or invalid_datetime_format
      or datetime_field_overflow
      or numeric_value_out_of_range
    then
      raise exception 'MF_INVALID_REQUEST';
  end;

  perform 1 from public.sucursales
  where id = p_sucursal_id and activo
  for share;

  if not found then
    raise exception 'MF_BRANCH_INVALID';
  end if;

  select id into v_empleado_id
  from public.empleados
  where nip_hash = p_nip_hash and activo
  for share;

  if not found then
    raise exception 'MF_EMPLOYEE_INVALID';
  end if;

  -- Todas las operaciones futuras del taller deben bloquear primero el folio.
  select * into v_folio
  from public.folios
  where id = p_folio_id and sucursal_id = p_sucursal_id
  for update;

  if not found then
    raise exception 'MF_RECORD_NOT_FOUND';
  end if;

  if v_folio.entregado_en is not null
    or v_folio.estado_global in (
      'en_transito', 'finalizado', 'listo_para_entregar', 'entregado'
    )
  then
    raise exception 'MF_FOLIO_NOT_AVAILABLE';
  end if;

  perform r.id from public.reparaciones as r
  where r.folio_id = p_folio_id
  order by r.id
  for update;

  perform c.id
  from public.cotizaciones as c
  join public.reparaciones as r on r.id = c.reparacion_id
  where r.folio_id = p_folio_id
  order by c.id
  for update of c;

  select * into v_reparacion
  from public.reparaciones
  where id = p_reparacion_id and folio_id = p_folio_id;

  if not found then
    raise exception 'MF_RECORD_NOT_FOUND';
  end if;

  select * into v_cotizacion
  from public.cotizaciones
  where id = p_cotizacion_id and reparacion_id = p_reparacion_id;

  if not found then
    raise exception 'MF_RECORD_NOT_FOUND';
  end if;

  if exists (
    select 1 from public.reparaciones as r
    where r.folio_id = p_folio_id
      and not exists (
        select 1 from public.cotizaciones as c
        where c.reparacion_id = r.id
      )
  ) then
    raise exception 'MF_QUOTATION_INCOMPLETE';
  end if;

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

  select inicial,adicional into strict v_venta,v_extra from private.precios_reparacion_v1(p_reparacion_id);
  if (v_venta * 100) is distinct from v_precio_cents
    or v_cotizacion.creado_en is distinct from v_creada_en
    or (v_extra * 100) is distinct from v_adicional_cents
    or v_cotizacion.motivo_recotizacion is distinct from (p_revision ->> 'extraReason')
    or v_cotizacion.recotizado_en is distinct from v_recotizada_en
  then
    raise exception 'MF_STALE_QUOTATION';
  end if;

  perform t.id from public.traslados as t
  where t.folio_id = p_folio_id
  order by t.id
  for share;

  if exists (
    select 1 from public.traslados as t
    where t.folio_id = p_folio_id and t.recibido_en is null
  ) then
    raise exception 'MF_FOLIO_NOT_AVAILABLE';
  end if;

  v_en_taller := exists (
    select 1 from public.traslados as t
    where t.folio_id = p_folio_id
      and t.direccion = 'sucursal_a_taller'
      and t.recibido_en is not null
  ) and not exists (
    select 1 from public.traslados as t
    where t.folio_id = p_folio_id
      and t.direccion = 'taller_a_sucursal'
      and t.recibido_en is not null
  );

  if p_objetivo = 'requote' and not v_en_taller then
    raise exception 'MF_REQUOTE_OUTSIDE_WORKSHOP';
  end if;

  v_now := pg_catalog.clock_timestamp();
  v_respuesta := p_respuesta::public.estado_respuesta_cotizacion;
  v_estado_reparacion := case when p_respuesta = 'autorizada'
    then 'autorizada'::public.estado_reparacion
    else 'rechazada_por_cliente'::public.estado_reparacion
  end;

  if p_objetivo='requote' and v_respuesta='autorizada' and v_en_taller then
    v_estado_reparacion:='en_reparacion';
  end if;
  if p_objetivo = 'quotation' then
    update public.cotizaciones
    set estado_cotizacion = v_respuesta, respondido_en = v_now
    where id = p_cotizacion_id;
    v_importe := v_venta;
  else
    update public.cotizaciones
    set estado_recotizacion = v_respuesta, recotizacion_respondida_en = v_now
    where id = p_cotizacion_id;
    v_importe := v_extra;
  end if;

  update public.reparaciones
  set estado = v_estado_reparacion
  where id = p_reparacion_id;

  select
    pg_catalog.bool_or(r.estado = 'esperando_cliente'),
    pg_catalog.bool_and(r.estado in (
      'finalizada', 'rechazada_por_cliente', 'rechazada_por_tecnico'
    )),
    pg_catalog.bool_and(r.estado in (
      'rechazada_por_cliente', 'rechazada_por_tecnico'
    ))
  into v_hay_esperando, v_todas_terminales, v_todas_rechazadas
  from public.reparaciones as r
  where r.folio_id = p_folio_id;

  if v_en_taller then
    v_estado_global := private.estado_global_taller_v1(p_folio_id);
  elsif v_hay_esperando then
    v_estado_global := 'esperando_cliente';
  elsif v_todas_terminales then
    if v_todas_rechazadas and not exists (
      select 1 from public.traslados as t where t.folio_id = p_folio_id
    ) then
      v_estado_global := 'listo_para_entregar';
    else
      v_estado_global := 'finalizado';
    end if;
  else
    v_estado_global := 'en_sucursal';
  end if;

  update public.folios
  set estado_global = v_estado_global
  where id = p_folio_id;

  v_detalle := pg_catalog.format(
    'Respuesta del cliente: %s. %s de %s. Importe: %s MXN.',
    p_respuesta,
    case when p_objetivo = 'quotation'
      then 'Cotización inicial' else 'Adicional de recotización' end,
    v_reparacion.subfolio,
    v_importe
  );

  -- El servidor selecciona este código del catálogo; no viene del formulario.
  insert into public.auditorias_empleados (
    empleado_id, sucursal_id, accion, folio_id, reparacion_id, detalle, creado_en
  ) values (
    v_empleado_id, p_sucursal_id, p_accion_auditoria,
    p_folio_id, p_reparacion_id, v_detalle, v_now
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
revoke all on function private.registrar_respuesta_cotizacion_v1 from public, anon, authenticated;
grant execute on function private.registrar_respuesta_cotizacion_v1 to service_role;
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
language sql security invoker set search_path = '' as $$
  select private.registrar_respuesta_cotizacion_v1(p_sucursal_id, p_folio_id, p_reparacion_id, p_cotizacion_id, p_nip_hash, p_objetivo, p_respuesta, p_revision, p_accion_auditoria);
$$;
revoke all on function public.registrar_respuesta_cotizacion_v1 from public, anon, authenticated;
grant execute on function public.registrar_respuesta_cotizacion_v1 to service_role;

commit;
