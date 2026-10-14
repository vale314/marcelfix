begin;

create or replace function public.confirmar_envio_taller_v1(
  p_sucursal_id uuid,
  p_folio_ids uuid[],
  p_nip_hash text
)
returns jsonb
language plpgsql
security invoker
set search_path = ''
set lock_timeout = '5s'
as $$
declare
  v_empleado_id uuid;
  v_empleado_nombre text;
  v_sucursal_nombre text;

  v_total integer;
  v_distintos bigint;
  v_bloqueados integer;
  v_guardados integer;

  v_folio_invalido_id uuid;
  v_folio_invalido text;

  v_now timestamptz;
  v_items jsonb;
begin
  -- Validación de parámetros y límite técnico por petición.

  if p_sucursal_id is null
    or p_nip_hash is null
    or p_nip_hash !~ '^[0-9a-f]{64}$'
    or p_folio_ids is null
    or pg_catalog.array_ndims(p_folio_ids) is distinct from 1
    or pg_catalog.cardinality(p_folio_ids) < 1
    or pg_catalog.cardinality(p_folio_ids) > 100
  then
    raise exception 'MF_INVALID_REQUEST';
  end if;

  v_total := pg_catalog.cardinality(p_folio_ids);

  select pg_catalog.count(distinct seleccion.folio_id)
  into v_distintos
  from pg_catalog.unnest(p_folio_ids) as seleccion(folio_id);

  -- También rechaza identificadores nulos dentro de la selección.
  if v_distintos <> v_total then
    raise exception 'MF_INVALID_REQUEST';
  end if;

  -- Sucursal activa.

  select s.nombre
  into v_sucursal_nombre
  from public.sucursales as s
  where s.id = p_sucursal_id
    and s.activo
  for share;

  if not found then
    raise exception 'MF_BRANCH_INVALID';
  end if;

  -- Empleado activo identificado mediante su NIP.

  select e.id, e.nombre_completo
  into v_empleado_id, v_empleado_nombre
  from public.empleados as e
  where e.nip_hash = p_nip_hash
    and e.activo
  for share;

  if not found then
    raise exception 'MF_EMPLOYEE_INVALID';
  end if;

  -- Bloquear primero todos los folios, siempre en el mismo orden.
  -- Ningún identificador puede pertenecer a otra sucursal.

  perform f.id
  from public.folios as f
  where f.sucursal_id = p_sucursal_id
    and f.id = any(p_folio_ids)
  order by f.id
  for update;

  get diagnostics v_bloqueados = row_count;

  if v_bloqueados <> v_total then
    raise exception 'MF_RECORD_NOT_FOUND';
  end if;

  -- Proteger los datos usados para comprobar la elegibilidad.
  -- Mantiene el orden folios -> reparaciones -> cotizaciones.

  perform r.id
  from public.reparaciones as r
  where r.folio_id = any(p_folio_ids)
  order by r.folio_id, r.id
  for update;

  perform c.id
  from public.cotizaciones as c
  join public.reparaciones as r
    on r.id = c.reparacion_id
  where r.folio_id = any(p_folio_ids)
  order by r.folio_id, c.id
  for update of c;

  perform p.id
  from public.pagos as p
  where p.folio_id = any(p_folio_ids)
  order by p.folio_id, p.id
  for share;

  perform t.id
  from public.traslados as t
  where t.folio_id = any(p_folio_ids)
  order by t.folio_id, t.id
  for update;

  -- Volver a comprobar la selección completa después de bloquearla.
  -- La vista concentra las reglas de cotización, respuesta y anticipo.

  select f.id, f.folio
  into v_folio_invalido_id, v_folio_invalido
  from public.folios as f
  where f.sucursal_id = p_sucursal_id
    and f.id = any(p_folio_ids)
    and not exists (
      select 1
      from public.folios_pendientes_envio_taller_v1 as pendiente
      where pendiente.id = f.id
        and pendiente.sucursal_id = p_sucursal_id
    )
  order by f.id
  limit 1;

  if found then
    if exists (
      select 1
      from public.traslados as t
      where t.folio_id = v_folio_invalido_id
    ) then
      raise exception using
        errcode = 'P0001',
        message = 'MF_TRANSFER_ALREADY_EXISTS',
        detail = pg_catalog.jsonb_build_object(
          'folioId', v_folio_invalido_id,
          'folio', v_folio_invalido
        )::text;
    end if;

    raise exception using
      errcode = 'P0001',
      message = 'MF_TRANSFER_NOT_ELIGIBLE',
      detail = pg_catalog.jsonb_build_object(
        'folioId', v_folio_invalido_id,
        'folio', v_folio_invalido
      )::text;
  end if;

  -- Todos los equipos son elegibles. Registrar el envío físico.

  v_now := pg_catalog.clock_timestamp();

  with insertados as (
    insert into public.traslados (
      folio_id,
      sucursal_id,
      direccion,
      enviado_en,
      recibido_en
    )
    select
      f.id,
      p_sucursal_id,
      'sucursal_a_taller'::public.direccion_traslado,
      v_now,
      null
    from public.folios as f
    where f.sucursal_id = p_sucursal_id
      and f.id = any(p_folio_ids)
    order by f.id
    returning id, folio_id
  )
  select pg_catalog.jsonb_agg(
    pg_catalog.jsonb_build_object(
      'transferId', insertados.id,
      'folioId', f.id,
      'folio', f.folio,
      'brand', f.marca,
      'model', f.modelo
    )
    order by f.folio, f.id
  )
  into v_items
  from insertados
  join public.folios as f
    on f.id = insertados.folio_id;

  if v_items is null
    or pg_catalog.jsonb_array_length(v_items) <> v_total
  then
    raise exception 'MF_TRANSACTION_FAILED';
  end if;

  -- Cambiar únicamente el estado global del equipo.
  -- Los estados de los subfolios conservan la respuesta del cliente.

  update public.folios
  set
    estado_global = 'en_transito'::public.estado_global_folio,
    actualizado_en = v_now
  where sucursal_id = p_sucursal_id
    and id = any(p_folio_ids)
    and estado_global = 'en_sucursal';

  get diagnostics v_guardados = row_count;

  if v_guardados <> v_total then
    raise exception 'MF_TRANSACTION_FAILED';
  end if;

  -- Una auditoría por folio enviado.

  insert into public.auditorias_empleados (
    empleado_id,
    sucursal_id,
    accion,
    folio_id,
    reparacion_id,
    detalle,
    creado_en
  )
  select
    v_empleado_id,
    p_sucursal_id,
    'Confirmó traslado',
    f.id,
    null,
    pg_catalog.format(
      'Envío de %s al Taller Principal. Traslado: %s.',
      f.folio,
      t.id
    ),
    v_now
  from public.folios as f
  join public.traslados as t
    on t.folio_id = f.id
    and t.direccion = 'sucursal_a_taller'
  where f.sucursal_id = p_sucursal_id
    and f.id = any(p_folio_ids)
  order by f.id;

  get diagnostics v_guardados = row_count;

  if v_guardados <> v_total then
    raise exception 'MF_TRANSACTION_FAILED';
  end if;

  return pg_catalog.jsonb_build_object(
    'branchId', p_sucursal_id,
    'branchName', v_sucursal_nombre,
    'employeeId', v_empleado_id,
    'employeeName', v_empleado_nombre,
    'destination', 'Taller Principal',
    'direction', 'sucursal_a_taller',
    'sentAt', v_now,
    'count', v_total,
    'items', v_items
  );
end;
$$;

revoke all
on function public.confirmar_envio_taller_v1(
  uuid, uuid[], text
)
from public, anon, authenticated;

grant execute
on function public.confirmar_envio_taller_v1(
  uuid, uuid[], text
)
to service_role;

notify pgrst, 'reload schema';

commit;