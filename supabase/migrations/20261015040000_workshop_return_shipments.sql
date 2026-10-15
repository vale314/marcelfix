begin;

-- Misma elegibilidad para el listado y para la confirmación bajo bloqueo.
create or replace view public.folios_pendientes_regreso_sucursal_v1
with (security_invoker = true) as
select f.*
from public.folios f
where f.estado_global = 'finalizado'
  and f.entregado_en is null
  and exists (
    select 1 from public.traslados t
    where t.folio_id = f.id and t.sucursal_id = f.sucursal_id
      and t.direccion = 'sucursal_a_taller' and t.recibido_en is not null
  )
  and not exists (
    select 1 from public.traslados t
    where t.folio_id = f.id and t.direccion = 'taller_a_sucursal'
  )
  and exists (select 1 from public.reparaciones r where r.folio_id = f.id)
  and not exists (
    select 1 from public.reparaciones r
    where r.folio_id = f.id
      and r.estado not in ('finalizada', 'rechazada_por_cliente', 'rechazada_por_tecnico')
  );

revoke all on public.folios_pendientes_regreso_sucursal_v1 from public, anon, authenticated;
grant select on public.folios_pendientes_regreso_sucursal_v1 to service_role;

create or replace function public.confirmar_regreso_sucursal_v1(
  p_folio_ids uuid[],
  p_nip_hash text
) returns jsonb
language plpgsql security invoker
set search_path = '' set lock_timeout = '5s'
as $$
declare
  v_count integer;
  v_rows integer;
  v_branch_ids uuid[];
  v_tecnico public.tecnicos%rowtype;
  v_folio public.folios%rowtype;
  v_branch_name text;
  v_transfer_id uuid;
  v_now timestamptz;
  v_items jsonb := '[]'::jsonb;
begin
  if p_folio_ids is null or cardinality(p_folio_ids) not between 1 and 100
    or array_position(p_folio_ids, null::uuid) is not null
    or p_nip_hash is null or p_nip_hash !~ '^[0-9a-f]{64}$' then
    raise exception using message = 'MF_INVALID_REQUEST';
  end if;
  v_count := cardinality(p_folio_ids);
  if (select count(distinct value) from unnest(p_folio_ids) value) <> v_count then
    raise exception using message = 'MF_INVALID_REQUEST';
  end if;

  select array_agg(distinct f.sucursal_id) into v_branch_ids
  from public.folios f where f.id = any(p_folio_ids);
  if v_branch_ids is null then raise exception using message = 'MF_RECORD_NOT_FOUND'; end if;

  -- Respeta el orden de bloqueo de las operaciones existentes del taller.
  perform s.id from public.sucursales s
  where s.id = any(v_branch_ids) order by s.id for share;
  select t.* into v_tecnico from public.tecnicos t
  where t.nip_hash = p_nip_hash and t.activo for share;
  if not found then raise exception using message = 'MF_TECHNICIAN_INVALID'; end if;

  perform f.id from public.folios f
  where f.id = any(p_folio_ids) order by f.id for update;
  get diagnostics v_rows = row_count;
  if v_rows <> v_count then raise exception using message = 'MF_RECORD_NOT_FOUND'; end if;

  perform r.id from public.reparaciones r
  where r.folio_id = any(p_folio_ids) order by r.id for update;
  perform t.id from public.traslados t
  where t.folio_id = any(p_folio_ids) order by t.id for update;

  v_now := clock_timestamp();
  for v_folio in select f.* from public.folios f where f.id = any(p_folio_ids) order by f.id loop
    if not (v_folio.sucursal_id = any(v_branch_ids))
      or not exists (
        select 1 from public.folios_pendientes_regreso_sucursal_v1 pending where pending.id = v_folio.id
      ) then
      raise exception using message = 'MF_RETURN_NOT_ELIGIBLE',
        detail = jsonb_build_object('folioId', v_folio.id, 'folio', v_folio.folio)::text;
    end if;
    if v_folio.creado_en > transaction_timestamp() or exists (
      select 1 from public.traslados t where t.folio_id = v_folio.id
      and t.direccion = 'sucursal_a_taller'
      and (t.enviado_en > v_now or t.recibido_en > v_now)
    ) then
      raise exception using message = 'MF_RETURN_NOT_READY';
    end if;
  end loop;

  for v_folio in select f.* from public.folios f where f.id = any(p_folio_ids) order by f.id loop
    select s.nombre into v_branch_name from public.sucursales s where s.id = v_folio.sucursal_id;
    if not found then raise exception using message = 'MF_RECORD_NOT_FOUND'; end if;

    insert into public.traslados(folio_id, sucursal_id, direccion, enviado_en)
    values(v_folio.id, v_folio.sucursal_id, 'taller_a_sucursal', v_now)
    returning id into v_transfer_id;
    get diagnostics v_rows = row_count;
    if v_rows <> 1 then raise exception using message = 'MF_TRANSACTION_FAILED'; end if;

    update public.folios set estado_global = 'en_transito'
    where id = v_folio.id and estado_global = 'finalizado' and entregado_en is null;
    get diagnostics v_rows = row_count;
    if v_rows <> 1 then raise exception using message = 'MF_TRANSACTION_FAILED'; end if;

    insert into public.auditorias_tecnicos(tecnico_id, sucursal_id, accion, folio_id, reparacion_id, detalle, creado_en)
    values(v_tecnico.id, v_folio.sucursal_id, 'ENVIO_EQUIPO', v_folio.id, null,
      format('Envió el equipo %s desde Taller Principal hacia %s. Traslado: %s.',
        v_folio.folio, v_branch_name, v_transfer_id), v_now);
    get diagnostics v_rows = row_count;
    if v_rows <> 1 then raise exception using message = 'MF_TRANSACTION_FAILED'; end if;

    v_items := v_items || jsonb_build_array(jsonb_build_object(
      'transferId', v_transfer_id, 'folioId', v_folio.id, 'folio', v_folio.folio,
      'brand', v_folio.marca, 'model', v_folio.modelo,
      'branchId', v_folio.sucursal_id, 'branchName', v_branch_name
    ));
  end loop;

  return jsonb_build_object(
    'technicianId', v_tecnico.id, 'technicianName', v_tecnico.nombre_completo,
    'origin', 'Taller Principal', 'direction', 'taller_a_sucursal',
    'sentAt', v_now, 'count', v_count, 'items', v_items
  );
end;
$$;

revoke all on function public.confirmar_regreso_sucursal_v1(uuid[], text) from public, anon, authenticated;
grant execute on function public.confirmar_regreso_sucursal_v1(uuid[], text) to service_role;

notify pgrst, 'reload schema';
commit;
