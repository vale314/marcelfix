-- MarcelFix V1: catálogo global de marcas y modelos (bloque 1).
-- Migración aditiva: el catálogo comienza vacío y los folios existentes
-- conservan sus textos y una referencia NULL. No cambia crear_recepcion_v1.

-- ---------------------------------------------------------------------------
-- Normalización compartida por las restricciones y el alta transaccional.
-- Se conserva la escritura visible; la clave compara mayúsculas y espacios.
-- Los signos de los modelos (+, -, etc.) conservan su significado.
-- ---------------------------------------------------------------------------

create function private.limpiar_nombre_catalogo_v1(p_nombre text)
returns text
language sql
immutable
strict
parallel safe
set search_path = ''
as $$
  select pg_catalog.btrim(pg_catalog.regexp_replace(
    pg_catalog.translate(p_nombre, pg_catalog.chr(160) || pg_catalog.chr(8239), '  '),
    '[[:space:]]+', ' ', 'g'
  ));
$$;

create function private.normalizar_nombre_catalogo_v1(p_nombre text)
returns text
language sql
immutable
strict
parallel safe
set search_path = ''
as $$
  select pg_catalog.lower(private.limpiar_nombre_catalogo_v1(p_nombre));
$$;

revoke all on function private.limpiar_nombre_catalogo_v1(text)
  from public, anon, authenticated;
revoke all on function private.normalizar_nombre_catalogo_v1(text)
  from public, anon, authenticated;
grant execute on function private.limpiar_nombre_catalogo_v1(text) to service_role;
grant execute on function private.normalizar_nombre_catalogo_v1(text) to service_role;

-- ---------------------------------------------------------------------------
-- Catálogo: solo los empleados dan altas en esta V1. El administrador edita.
-- La sucursal registra el origen del alta; no limita el uso del catálogo.
-- ---------------------------------------------------------------------------

create table public.marcas_catalogo (
  id uuid primary key default gen_random_uuid(),
  nombre text not null,
  nombre_normalizado text generated always as (
    private.normalizar_nombre_catalogo_v1(nombre)
  ) stored not null,
  creado_por_empleado_id uuid not null,
  sucursal_origen_id uuid not null,
  creado_en timestamptz not null default now(),
  actualizado_en timestamptz not null default now(),
  actualizado_por_admin_id uuid,

  constraint uq_marcas_catalogo_nombre_normalizado unique (nombre_normalizado),
  constraint fk_marcas_catalogo_empleado
    foreign key (creado_por_empleado_id) references public.empleados(id) on delete restrict,
  constraint fk_marcas_catalogo_sucursal
    foreign key (sucursal_origen_id) references public.sucursales(id) on delete restrict,
  constraint fk_marcas_catalogo_admin
    foreign key (actualizado_por_admin_id) references auth.users(id) on delete restrict,
  constraint ck_marcas_catalogo_nombre check (
    char_length(nombre) between 1 and 120
    and nombre = private.limpiar_nombre_catalogo_v1(nombre)
  ),
  constraint ck_marcas_catalogo_fechas check (actualizado_en >= creado_en)
);

create table public.modelos_catalogo (
  id uuid primary key default gen_random_uuid(),
  marca_id uuid not null,
  nombre text not null,
  nombre_normalizado text generated always as (
    private.normalizar_nombre_catalogo_v1(nombre)
  ) stored not null,
  creado_por_empleado_id uuid not null,
  sucursal_origen_id uuid not null,
  creado_en timestamptz not null default now(),
  actualizado_en timestamptz not null default now(),
  actualizado_por_admin_id uuid,

  constraint uq_modelos_catalogo_marca_nombre unique (marca_id, nombre_normalizado),
  constraint fk_modelos_catalogo_marca
    foreign key (marca_id) references public.marcas_catalogo(id) on delete restrict,
  constraint fk_modelos_catalogo_empleado
    foreign key (creado_por_empleado_id) references public.empleados(id) on delete restrict,
  constraint fk_modelos_catalogo_sucursal
    foreign key (sucursal_origen_id) references public.sucursales(id) on delete restrict,
  constraint fk_modelos_catalogo_admin
    foreign key (actualizado_por_admin_id) references auth.users(id) on delete restrict,
  constraint ck_modelos_catalogo_nombre check (
    char_length(nombre) between 1 and 120
    and nombre = private.limpiar_nombre_catalogo_v1(nombre)
  ),
  constraint ck_modelos_catalogo_fechas check (actualizado_en >= creado_en)
);

alter table public.folios
  add column modelo_catalogo_id uuid,
  add constraint fk_folios_modelo_catalogo
    foreign key (modelo_catalogo_id) references public.modelos_catalogo(id) on delete restrict;

create index idx_folios_modelo_catalogo
  on public.folios (modelo_catalogo_id) where modelo_catalogo_id is not null;

-- El índice único de modelos empieza por marca_id y ya sirve para esa relación.
-- No se actualizan textos, fechas, estados ni referencias de folios anteriores.

-- ---------------------------------------------------------------------------
-- Trazabilidad de las futuras ediciones administrativas.
-- La autorización admin + aal2 se comprobará en las Server Actions del bloque 3.
-- Los clientes autenticados nunca reciben permiso directo de escritura.
-- ---------------------------------------------------------------------------

create function private.actualizar_registro_catalogo_v1()
returns trigger
language plpgsql
volatile
set search_path = ''
as $$
begin
  if new.id is distinct from old.id
    or new.creado_por_empleado_id is distinct from old.creado_por_empleado_id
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

revoke all on function private.actualizar_registro_catalogo_v1()
  from public, anon, authenticated;
grant execute on function private.actualizar_registro_catalogo_v1() to service_role;

create trigger trg_marcas_catalogo_actualizado
before update on public.marcas_catalogo
for each row execute function private.actualizar_registro_catalogo_v1();

create trigger trg_modelos_catalogo_actualizado
before update on public.modelos_catalogo
for each row execute function private.actualizar_registro_catalogo_v1();

-- ---------------------------------------------------------------------------
-- RLS y privilegios: lectura administrativa con MFA, escritura solo del servidor.
-- Next.js valida la cookie de sucursal antes de consultar/crear como service_role.
-- Las búsquedas de empleados devolverán únicamente identificadores y nombres.
-- ---------------------------------------------------------------------------

alter table public.marcas_catalogo enable row level security;
alter table public.modelos_catalogo enable row level security;

revoke all on table public.marcas_catalogo, public.modelos_catalogo
  from public, anon, authenticated, service_role;

grant select on table public.marcas_catalogo, public.modelos_catalogo
  to authenticated;
grant select, insert on table public.marcas_catalogo, public.modelos_catalogo
  to service_role;
grant update (nombre, actualizado_por_admin_id) on public.marcas_catalogo
  to service_role;
grant update (marca_id, nombre, actualizado_por_admin_id) on public.modelos_catalogo
  to service_role;

create policy marcas_catalogo_select_admin
on public.marcas_catalogo for select to authenticated
using ((select private.es_admin_mfa()));

create policy modelos_catalogo_select_admin
on public.modelos_catalogo for select to authenticated
using ((select private.es_admin_mfa()));

-- ---------------------------------------------------------------------------
-- Alta atómica de marca + modelo, o de un modelo dentro de una marca existente.
-- Se recibe el HMAC calculado por Next.js, nunca el NIP en texto plano.
-- Un conflicto de unicidad reutiliza el registro sin cambiar su creador.
-- ---------------------------------------------------------------------------

create function public.crear_equipo_catalogo_v1(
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
    from public.marcas_catalogo m where m.id = p_marca_id for share;
    if not found then
      raise exception using message = 'MF_CATALOG_BRAND_NOT_FOUND';
    end if;
  else
    insert into public.marcas_catalogo (
      nombre, creado_por_empleado_id, sucursal_origen_id
    ) values (
      v_marca_nombre, v_empleado_id, p_sucursal_id
    )
    on conflict on constraint uq_marcas_catalogo_nombre_normalizado do nothing
    returning id, nombre into v_marca_id, v_marca_nombre;

    v_marca_creada := found;
    if not v_marca_creada then
      select m.id, m.nombre into v_marca_id, v_marca_nombre
      from public.marcas_catalogo m
      where m.nombre_normalizado = v_marca_clave for share;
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
  on conflict on constraint uq_modelos_catalogo_marca_nombre do nothing
  returning id, nombre into v_modelo_id, v_modelo_nombre;

  v_modelo_creado := found;
  if not v_modelo_creado then
    select m.id, m.nombre into v_modelo_id, v_modelo_nombre
    from public.modelos_catalogo m
    where m.marca_id = v_marca_id and m.nombre_normalizado = v_modelo_clave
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

comment on table public.marcas_catalogo is
  'Marcas compartidas entre sucursales; alta por empleado y corrección administrativa.';
comment on table public.modelos_catalogo is
  'Modelos únicos por marca; los textos históricos de folios permanecen independientes.';
comment on column public.folios.modelo_catalogo_id is
  'Referencia opcional al catálogo; NULL en folios previos y durante la transición.';
comment on function public.crear_equipo_catalogo_v1(uuid, text, text, uuid, text) is
  'Alta atómica con sucursal y empleado activos. Solo Next.js con service_role y NIP HMAC.';
