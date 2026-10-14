begin;

grant usage on schema private to service_role;

-- Las operaciones llaman este cálculo con el folio y sus subfolios bloqueados.
create or replace function private.estado_global_taller_v1(p_folio_id uuid)
returns public.estado_global_folio
language sql stable security invoker set search_path = ''
as $$
  select case
    when count(*) = 0 then 'en_reparacion'
    when bool_or(r.estado in ('pendiente_cotizacion', 'autorizada', 'en_reparacion')) then 'en_reparacion'
    when bool_or(r.estado = 'esperando_cliente') then 'esperando_cliente'
    else 'finalizado'
  end::public.estado_global_folio
  from public.reparaciones r where r.folio_id = p_folio_id;
$$;

revoke all on function private.estado_global_taller_v1(uuid) from public, anon, authenticated;
grant execute on function private.estado_global_taller_v1(uuid) to service_role;

create or replace function public.actualizar_reparacion_taller_v1(
  p_folio_id uuid,
  p_reparacion_id uuid,
  p_revision timestamptz,
  p_operacion text,
  p_datos jsonb,
  p_nip_hash text
) returns jsonb
language plpgsql security invoker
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
  v_texto text;
  v_accion text;
  v_detalle text;
  v_foto_id uuid;
  v_ruta text;
  v_ruta_eliminada text;
  v_orden integer;
  v_rows integer;
begin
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
    v_accion := 'COTIZO_REPARACION';
    v_detalle := format('Cotizó %s. Refacciones: %s MXN. Honorarios: %s MXN.',
      v_reparacion.subfolio, v_refacciones / 100, v_honorarios / 100);

  elsif p_operacion = 'recotizar' then
    if v_cotizacion.monto_recotizacion is not null then
      raise exception using message = 'MF_REQUOTE_ALREADY_EXISTS';
    end if;
    if jsonb_typeof(p_datos -> 'extraCents') is distinct from 'number'
      or jsonb_typeof(p_datos -> 'reason') is distinct from 'string' then
      raise exception using message = 'MF_INVALID_REQUEST';
    end if;
    v_adicional := (p_datos ->> 'extraCents')::numeric;
    v_texto := btrim(p_datos ->> 'reason');
    if v_adicional <= 0 or v_adicional > 999999999999 or v_adicional <> trunc(v_adicional)
      or v_texto = '' or char_length(v_texto) > 5000 then
      raise exception using message = 'MF_INVALID_REQUEST';
    end if;
    update public.cotizaciones set monto_recotizacion = v_adicional / 100,
      motivo_recotizacion = v_texto, estado_recotizacion = 'pendiente',
      recotizado_en = v_now, recotizada_por_tecnico_id = v_tecnico.id,
      recotizacion_respondida_en = null
    where id = v_cotizacion.id;
    get diagnostics v_rows = row_count;
    if v_rows <> 1 then raise exception using message = 'MF_TRANSACTION_FAILED'; end if;
    v_estado := 'esperando_cliente';
    v_accion := 'RECOTIZO_REPARACION';
    v_detalle := format('Recotizó %s. Adicional: %s MXN. Motivo: %s', v_reparacion.subfolio, v_adicional / 100, v_texto);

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

revoke all on function public.actualizar_reparacion_taller_v1(uuid, uuid, timestamptz, text, jsonb, text)
  from public, anon, authenticated;
grant execute on function public.actualizar_reparacion_taller_v1(uuid, uuid, timestamptz, text, jsonb, text)
  to service_role;

notify pgrst, 'reload schema';
commit;
