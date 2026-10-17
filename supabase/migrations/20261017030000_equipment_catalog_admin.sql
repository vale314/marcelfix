-- MarcelFix V1: disponibilidad y edición administrativa del catálogo (bloque 3).
-- Conserva los IDs, las referencias de folios y sus textos históricos.
-- Un nombre desactivado puede volver a darse de alta con un ID nuevo.

alter table public.marcas_catalogo
  add column activo boolean not null default true;
alter table public.modelos_catalogo
  add column activo boolean not null default true;

alter table public.marcas_catalogo
  drop constraint uq_marcas_catalogo_nombre_normalizado;
alter table public.modelos_catalogo
  drop constraint uq_modelos_catalogo_marca_nombre;

create unique index uq_marcas_catalogo_nombre_activo
  on public.marcas_catalogo (nombre_normalizado) where activo = true;
create unique index uq_modelos_catalogo_marca_nombre_activo
  on public.modelos_catalogo (marca_id, nombre_normalizado) where activo = true;

-- También cubre modelos desactivados para relaciones y consultas del admin.
create index idx_modelos_catalogo_marca on public.modelos_catalogo (marca_id);

-- La escritura administrativa sigue pasando por Server Actions con admin + aal2.
-- El trigger original conserva creador/origen y exige actualizado_por_admin_id.
grant update (activo) on public.marcas_catalogo to service_role;
grant update (activo) on public.modelos_catalogo to service_role;

-- El alta conserva firma, NIP HMAC, transacción y orden de bloqueos originales.
-- Los conflictos reutilizan únicamente registros activos.

create or replace function public.crear_equipo_catalogo_v1(
  p_sucursal_id uuid,
  p_nip_hash text,
  p_modelo_nombre text,
  p_marca_id uuid default null,
  p_marca_nombre text default null
)
returns jsonb
language plpgsql
security invoker
set search_path = ''
set lock_timeout = '5s'
as $$
declare
  v_empleado_id uuid;
  v_marca_id uuid;
  v_marca_nombre text;
  v_marca_clave text;
  v_modelo_id uuid;
  v_modelo_nombre text;
  v_modelo_clave text;
  v_marca_creada boolean := false;
  v_modelo_creado boolean := false;
begin
  if p_sucursal_id is null
    or p_nip_hash is null or p_nip_hash !~ '^[0-9a-f]{64}$'
    or (p_marca_id is not null and p_marca_nombre is not null) then
    raise exception using message = 'MF_CATALOG_INVALID_REQUEST';
  end if;

  if p_modelo_nombre is null or octet_length(p_modelo_nombre) > 2048 then
    raise exception using message = 'MF_CATALOG_INVALID_MODEL';
  end if;

  v_modelo_nombre := private.limpiar_nombre_catalogo_v1(p_modelo_nombre);
  if char_length(v_modelo_nombre) not between 1 and 120 then
    raise exception using message = 'MF_CATALOG_INVALID_MODEL';
  end if;
  v_modelo_clave := private.normalizar_nombre_catalogo_v1(v_modelo_nombre);

  if p_marca_id is null then
    if p_marca_nombre is null or octet_length(p_marca_nombre) > 2048 then
      raise exception using message = 'MF_CATALOG_INVALID_BRAND';
    end if;

    v_marca_nombre := private.limpiar_nombre_catalogo_v1(p_marca_nombre);
    if char_length(v_marca_nombre) not between 1 and 120 then
      raise exception using message = 'MF_CATALOG_INVALID_BRAND';
    end if;
    v_marca_clave := private.normalizar_nombre_catalogo_v1(v_marca_nombre);
  end if;

  -- Conserva el orden sucursal / empleado / marca / modelo en los bloqueos.
  perform s.id from public.sucursales s
  where s.id = p_sucursal_id and s.activo = true for share;
  if not found then
    raise exception using message = 'MF_CATALOG_BRANCH_INVALID';
  end if;

  select e.id into v_empleado_id from public.empleados e
  where e.nip_hash = p_nip_hash and e.activo = true for share;
  if not found then
    raise exception using message = 'MF_CATALOG_NIP_INVALID';
  end if;

  if p_marca_id is not null then
    select m.id, m.nombre into v_marca_id, v_marca_nombre
    from public.marcas_catalogo m where m.id = p_marca_id and m.activo = true for share;
    if not found then
      raise exception using message = 'MF_CATALOG_BRAND_NOT_FOUND';
    end if;
  else
    insert into public.marcas_catalogo (
      nombre, creado_por_empleado_id, sucursal_origen_id
    ) values (
      v_marca_nombre, v_empleado_id, p_sucursal_id
    )
    on conflict (nombre_normalizado) where activo = true do nothing
    returning id, nombre into v_marca_id, v_marca_nombre;

    v_marca_creada := found;
    if not v_marca_creada then
      select m.id, m.nombre into v_marca_id, v_marca_nombre
      from public.marcas_catalogo m
      where m.nombre_normalizado = v_marca_clave and m.activo = true for share;
      if not found then
        raise exception using message = 'MF_CATALOG_CHANGED';
      end if;
    end if;
  end if;

  insert into public.modelos_catalogo (
    marca_id, nombre, creado_por_empleado_id, sucursal_origen_id
  ) values (
    v_marca_id, v_modelo_nombre, v_empleado_id, p_sucursal_id
  )
  on conflict (marca_id, nombre_normalizado) where activo = true do nothing
  returning id, nombre into v_modelo_id, v_modelo_nombre;

  v_modelo_creado := found;
  if not v_modelo_creado then
    select m.id, m.nombre into v_modelo_id, v_modelo_nombre
    from public.modelos_catalogo m
    where m.marca_id = v_marca_id and m.nombre_normalizado = v_modelo_clave and m.activo = true
    for share;
    if not found then
      raise exception using message = 'MF_CATALOG_CHANGED';
    end if;
  end if;

  return jsonb_build_object(
    'brand', jsonb_build_object('id', v_marca_id, 'name', v_marca_nombre),
    'model', jsonb_build_object(
      'id', v_modelo_id, 'brandId', v_marca_id, 'name', v_modelo_nombre
    ),
    'brandCreated', v_marca_creada,
    'modelCreated', v_modelo_creado
  );
end;
$$;

revoke all on function public.crear_equipo_catalogo_v1(uuid, text, text, uuid, text)
  from public, anon, authenticated;
grant execute on function public.crear_equipo_catalogo_v1(uuid, text, text, uuid, text)
  to service_role;

comment on column public.marcas_catalogo.activo is
  'Disponibilidad para nuevas selecciones. Desactivar una marca oculta sus modelos sin modificar el estado individual de estos.';
comment on column public.modelos_catalogo.activo is
  'Disponible en recepción solo si el modelo y su marca están activos. Los folios anteriores conservan la referencia.';
comment on table public.modelos_catalogo is
  'Modelos compartidos entre sucursales, únicos entre activos de una misma marca.';
comment on function public.crear_equipo_catalogo_v1(uuid, text, text, uuid, text) is
  'Alta atómica con sucursal y empleado activos; considera solo marcas y modelos activos. Registros inactivos no impiden un alta nueva.';
