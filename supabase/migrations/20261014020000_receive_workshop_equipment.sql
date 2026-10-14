-- La sesión del taller se valida en el servidor. Solo service_role ejecuta esta RPC.
create or replace function public.recibir_equipo_taller_v1(
  p_folio_id uuid,
  p_traslado_id uuid,
  p_nip_hash text
) returns jsonb
language plpgsql
security invoker
set search_path = ''
set lock_timeout = '5s'
as $$
declare
  v_sucursal_id uuid;
  v_sucursal public.sucursales%rowtype;
  v_tecnico public.tecnicos%rowtype;
  v_folio public.folios%rowtype;
  v_traslado public.traslados%rowtype;
  v_recibido_en timestamptz;
  v_affected integer;
begin
  if p_folio_id is null or p_traslado_id is null
    or p_nip_hash is null or p_nip_hash !~ '^[0-9a-f]{64}$' then
    raise exception using message = 'MF_INVALID_REQUEST';
  end if;

  select f.sucursal_id into v_sucursal_id
  from public.folios f where f.id = p_folio_id;
  if not found then
    raise exception using message = 'MF_FOLIO_NOT_FOUND';
  end if;

  -- Mantiene el orden sucursal / responsable / folio / traslados del envío.
  -- Una sucursal desactivada puede completar un envío que ya salió de ella.
  select s.* into v_sucursal from public.sucursales s
  where s.id = v_sucursal_id for share;
  if not found then
    raise exception using message = 'MF_FOLIO_NOT_FOUND';
  end if;

  select t.* into v_tecnico from public.tecnicos t
  where t.nip_hash = p_nip_hash and t.activo = true for share;
  if not found then
    raise exception using message = 'MF_TECHNICIAN_INVALID';
  end if;

  select f.* into v_folio from public.folios f
  where f.id = p_folio_id for update;
  if not found then
    raise exception using message = 'MF_FOLIO_NOT_FOUND';
  end if;
  if v_folio.sucursal_id <> v_sucursal_id then
    raise exception using message = 'MF_STATE_CHANGED';
  end if;

  perform t.id from public.traslados t
  where t.folio_id = p_folio_id order by t.id for update;

  select t.* into v_traslado from public.traslados t
  where t.id = p_traslado_id and t.folio_id = p_folio_id
    and t.sucursal_id = v_sucursal_id;
  if not found then
    raise exception using message = 'MF_TRANSFER_NOT_FOUND';
  end if;
  if v_traslado.direccion <> 'sucursal_a_taller'::public.direccion_traslado then
    raise exception using message = 'MF_TRANSFER_INVALID';
  end if;
  if v_traslado.recibido_en is not null then
    raise exception using message = 'MF_TRANSFER_ALREADY_RECEIVED';
  end if;
  if v_folio.entregado_en is not null
    or v_folio.estado_global <> 'en_transito'::public.estado_global_folio
    or exists (
      select 1 from public.traslados t
      where t.folio_id = p_folio_id
        and t.direccion = 'taller_a_sucursal'::public.direccion_traslado
    ) then
    raise exception using message = 'MF_STATE_CHANGED';
  end if;

  v_recibido_en := clock_timestamp();
  if v_traslado.enviado_en > v_recibido_en
    or v_folio.creado_en > transaction_timestamp() then
    raise exception using message = 'MF_TRANSFER_NOT_READY';
  end if;

  update public.traslados set recibido_en = v_recibido_en
  where id = v_traslado.id and recibido_en is null;
  get diagnostics v_affected = row_count;
  if v_affected <> 1 then
    raise exception using message = 'MF_TRANSACTION_FAILED';
  end if;

  -- Llegar al taller no inicia ni modifica las reparaciones individuales.
  update public.folios
  set estado_global = 'en_reparacion'::public.estado_global_folio,
      actualizado_en = v_recibido_en
  where id = v_folio.id and sucursal_id = v_sucursal_id
    and estado_global = 'en_transito'::public.estado_global_folio
    and entregado_en is null;
  get diagnostics v_affected = row_count;
  if v_affected <> 1 then
    raise exception using message = 'MF_TRANSACTION_FAILED';
  end if;

  insert into public.auditorias_tecnicos (
    tecnico_id, sucursal_id, accion, folio_id, reparacion_id, detalle, creado_en
  ) values (
    v_tecnico.id, v_sucursal_id, 'Recibió equipo', v_folio.id, null,
    format('Recibió el equipo %s en taller desde %s. Traslado: %s.',
      v_folio.folio, v_sucursal.nombre, v_traslado.id),
    v_recibido_en
  );
  get diagnostics v_affected = row_count;
  if v_affected <> 1 then
    raise exception using message = 'MF_TRANSACTION_FAILED';
  end if;

  return jsonb_build_object(
    'transferId', v_traslado.id,
    'folioId', v_folio.id,
    'folio', v_folio.folio,
    'brand', v_folio.marca,
    'model', v_folio.modelo,
    'branchId', v_sucursal.id,
    'branchName', v_sucursal.nombre,
    'technicianId', v_tecnico.id,
    'technicianName', v_tecnico.nombre_completo,
    'direction', 'sucursal_a_taller',
    'sentAt', v_traslado.enviado_en,
    'receivedAt', v_recibido_en,
    'globalState', 'en_reparacion'
  );
end;
$$;

revoke all on function public.recibir_equipo_taller_v1(uuid, uuid, text)
  from public, anon, authenticated;
grant execute on function public.recibir_equipo_taller_v1(uuid, uuid, text)
  to service_role;

comment on function public.recibir_equipo_taller_v1(uuid, uuid, text) is
  'Recibe un envío sucursal_a_taller con NIP de técnico activo y auditoría atómica.';
