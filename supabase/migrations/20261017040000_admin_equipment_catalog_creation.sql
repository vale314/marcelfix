-- MarcelFix V1: altas de catálogo por el admin sin NIP ni sucursal.
-- Cada registro conserva un único origen: empleado + sucursal, o admin.

alter table public.marcas_catalogo
  alter column creado_por_empleado_id drop not null,
  alter column sucursal_origen_id drop not null,
  add column creado_por_admin_id uuid,
  add constraint fk_marcas_catalogo_admin_creador
    foreign key (creado_por_admin_id) references auth.users(id) on delete restrict,
  add constraint ck_marcas_catalogo_creador check (
    (creado_por_empleado_id is not null and sucursal_origen_id is not null and creado_por_admin_id is null)
    or (creado_por_empleado_id is null and sucursal_origen_id is null and creado_por_admin_id is not null)
  );

alter table public.modelos_catalogo
  alter column creado_por_empleado_id drop not null,
  alter column sucursal_origen_id drop not null,
  add column creado_por_admin_id uuid,
  add constraint fk_modelos_catalogo_admin_creador
    foreign key (creado_por_admin_id) references auth.users(id) on delete restrict,
  add constraint ck_modelos_catalogo_creador check (
    (creado_por_empleado_id is not null and sucursal_origen_id is not null and creado_por_admin_id is null)
    or (creado_por_empleado_id is null and sucursal_origen_id is null and creado_por_admin_id is not null)
  );

create or replace function private.actualizar_registro_catalogo_v1()
returns trigger
language plpgsql
volatile
set search_path = ''
as $$
begin
  if new.id is distinct from old.id
    or new.creado_por_empleado_id is distinct from old.creado_por_empleado_id
    or new.creado_por_admin_id is distinct from old.creado_por_admin_id
    or new.sucursal_origen_id is distinct from old.sucursal_origen_id
    or new.creado_en is distinct from old.creado_en then
    raise exception using message = 'MF_CATALOG_CREATOR_IMMUTABLE';
  end if;
  if new.actualizado_por_admin_id is null then
    raise exception using message = 'MF_CATALOG_ADMIN_REQUIRED';
  end if;
  new.actualizado_en := clock_timestamp();
  return new;
end;
$$;

-- El servidor obtiene p_admin_id de la sesión validada con role=admin y aal2.
-- Se conserva el RPC del empleado, sus validaciones y los índices de activos.
create function public.crear_equipo_catalogo_admin_v1(
  p_admin_id uuid,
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
  v_marca_id uuid;
  v_marca_nombre text;
  v_marca_clave text;
  v_modelo_id uuid;
  v_modelo_nombre text;
  v_modelo_clave text;
  v_marca_creada boolean := false;
  v_modelo_creado boolean := false;
begin
  if p_admin_id is null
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

  if p_marca_id is not null then
    select m.id, m.nombre into v_marca_id, v_marca_nombre
    from public.marcas_catalogo m
    where m.id = p_marca_id and m.activo = true for share;
    if not found then
      raise exception using message = 'MF_CATALOG_BRAND_NOT_FOUND';
    end if;
  else
    insert into public.marcas_catalogo (nombre, creado_por_admin_id)
    values (v_marca_nombre, p_admin_id)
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

  insert into public.modelos_catalogo (marca_id, nombre, creado_por_admin_id)
  values (v_marca_id, v_modelo_nombre, p_admin_id)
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
    'model', jsonb_build_object('id', v_modelo_id, 'brandId', v_marca_id, 'name', v_modelo_nombre),
    'brandCreated', v_marca_creada,
    'modelCreated', v_modelo_creado
  );
end;
$$;

revoke all on function public.crear_equipo_catalogo_admin_v1(uuid, text, uuid, text)
  from public, anon, authenticated;
grant execute on function public.crear_equipo_catalogo_admin_v1(uuid, text, uuid, text)
  to service_role;

comment on table public.marcas_catalogo is
  'Marcas compartidas entre sucursales. Altas por empleado con sucursal o por administrador; edición administrativa.';
comment on column public.marcas_catalogo.creado_por_admin_id is
  'Administrador creador cuando el alta se hace desde admin. Excluyente con empleado y sucursal; inmutable.';
comment on column public.modelos_catalogo.creado_por_admin_id is
  'Administrador creador cuando el alta se hace desde admin. Excluyente con empleado y sucursal; inmutable.';
comment on function public.crear_equipo_catalogo_admin_v1(uuid, text, uuid, text) is
  'Alta atómica de marca y modelo activos por administrador. Solo servidor; sesión admin + MFA validada por Next.js.';
