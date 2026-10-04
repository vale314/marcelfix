-- MarcelFix V1
-- PostgreSQL / Supabase
-- Modelo aprobado: 16 tablas, un taller y multiples sucursales.
--
-- Decisiones de acceso:
--   * Admin: Supabase Auth + TOTP (aal2), rol app_metadata.role = 'admin'.
--   * Taller: cuenta compartida de Supabase Auth, rol app_metadata.role = 'taller'.
--   * Empleados: sin Supabase Auth; operan mediante Server Actions de Next.js.
--   * Los clientes autenticados tienen lectura controlada por RLS.
--   * Todas las escrituras pasan por el servidor de Next.js con una secret key.
--   * pin_hash, nip_hash y seguridad_folios nunca se exponen directamente.
--   * Los hashes de PIN/NIP deben generarse con HMAC y una clave secreta del servidor.


-- -----------------------------------------------------------------------------
-- Esquema privado para funciones auxiliares no expuestas por la Data API
-- -----------------------------------------------------------------------------

create schema if not exists private;
revoke all on schema private from public;
grant usage on schema private to authenticated, service_role;

-- -----------------------------------------------------------------------------
-- Enums V1
-- -----------------------------------------------------------------------------

create type public.estado_global_folio as enum (
  'en_sucursal',
  'en_transito',
  'en_reparacion',
  'esperando_cliente',
  'finalizado',
  'listo_para_entregar',
  'entregado'
);

create type public.estado_reparacion as enum (
  'pendiente_cotizacion',
  'esperando_cliente',
  'autorizada',
  'en_reparacion',
  'rechazada_por_cliente',
  'rechazada_por_tecnico',
  'finalizada'
);

create type public.origen_reparacion as enum (
  'recepcion',
  'tecnico'
);

create type public.fuente_identificacion as enum (
  'manual',
  'techspecs'
);

create type public.nivel_confianza_ia as enum (
  'baja',
  'media',
  'alta'
);

create type public.estado_respuesta_cotizacion as enum (
  'pendiente',
  'autorizada',
  'rechazada'
);

create type public.tipo_pago as enum (
  'anticipo',
  'liquidacion'
);

create type public.metodo_pago as enum (
  'efectivo',
  'tarjeta',
  'transferencia'
);

create type public.direccion_traslado as enum (
  'sucursal_a_taller',
  'taller_a_sucursal'
);

-- -----------------------------------------------------------------------------
-- Folios visibles
-- -----------------------------------------------------------------------------

create sequence public.folios_numero_seq start with 1 increment by 1;

create function private.siguiente_folio()
returns text
language plpgsql
volatile
set search_path = ''
as $$
declare
  v_numero bigint;
  v_texto text;
begin
  v_numero := nextval('public.folios_numero_seq'::regclass);
  v_texto := case
    when v_numero < 100000 then lpad(v_numero::text, 5, '0')
    else v_numero::text
  end;

  return 'MF-' || v_texto;
end;
$$;

revoke all on function private.siguiente_folio() from public, anon, authenticated;
grant execute on function private.siguiente_folio() to service_role;
revoke all on sequence public.folios_numero_seq from anon, authenticated;
grant usage, select on sequence public.folios_numero_seq to service_role;

-- -----------------------------------------------------------------------------
-- 1. Sucursales
-- -----------------------------------------------------------------------------

create table public.sucursales (
  id uuid primary key default gen_random_uuid(),
  nombre text not null,
  direccion text not null,
  pin_hash text not null,
  activo boolean not null default true,
  creado_en timestamptz not null default now(),
  actualizado_en timestamptz not null default now(),

  constraint uq_sucursales_nombre unique (nombre),
  constraint ck_sucursales_nombre check (btrim(nombre) <> ''),
  constraint ck_sucursales_direccion check (btrim(direccion) <> ''),
  constraint ck_sucursales_pin_hash check (btrim(pin_hash) <> ''),
  constraint ck_sucursales_fechas check (actualizado_en >= creado_en)
);

-- -----------------------------------------------------------------------------
-- 2. Empleados
-- -----------------------------------------------------------------------------

create table public.empleados (
  id uuid primary key default gen_random_uuid(),
  nombre_completo text not null,
  nip_hash text not null,
  activo boolean not null default true,
  creado_en timestamptz not null default now(),
  actualizado_en timestamptz not null default now(),

  constraint uq_empleados_nip_hash unique (nip_hash),
  constraint ck_empleados_nombre check (btrim(nombre_completo) <> ''),
  constraint ck_empleados_nip_hash check (btrim(nip_hash) <> ''),
  constraint ck_empleados_fechas check (actualizado_en >= creado_en)
);

-- -----------------------------------------------------------------------------
-- 3. Tecnicos
-- -----------------------------------------------------------------------------

create table public.tecnicos (
  id uuid primary key default gen_random_uuid(),
  nombre_completo text not null,
  nip_hash text not null,
  activo boolean not null default true,
  creado_en timestamptz not null default now(),
  actualizado_en timestamptz not null default now(),

  constraint uq_tecnicos_nip_hash unique (nip_hash),
  constraint ck_tecnicos_nombre check (btrim(nombre_completo) <> ''),
  constraint ck_tecnicos_nip_hash check (btrim(nip_hash) <> ''),
  constraint ck_tecnicos_fechas check (actualizado_en >= creado_en)
);

-- -----------------------------------------------------------------------------
-- 4. Folios: una recepcion independiente de cliente + equipo
-- -----------------------------------------------------------------------------

create table public.folios (
  id uuid primary key default gen_random_uuid(),
  folio text not null default private.siguiente_folio(),
  sucursal_id uuid not null,

  cliente_nombre text not null,
  cliente_telefono text not null,

  marca text not null,
  modelo text not null,
  capacidad text,
  color text,
  imei text,
  numero_serie text,
  numero_modelo text,
  fuente_identificacion public.fuente_identificacion not null default 'manual',
  producto_externo_id text,

  descripcion_problema text not null,
  estado_global public.estado_global_folio not null default 'en_sucursal',

  recibido_por_empleado_id uuid not null,
  entregado_por_empleado_id uuid,
  observaciones_entrega text,
  entregado_en timestamptz,

  creado_en timestamptz not null default now(),
  actualizado_en timestamptz not null default now(),

  constraint uq_folios_folio unique (folio),
  constraint uq_folios_id_sucursal unique (id, sucursal_id),
  constraint fk_folios_sucursal
    foreign key (sucursal_id) references public.sucursales(id) on delete restrict,
  constraint fk_folios_empleado_recepcion
    foreign key (recibido_por_empleado_id) references public.empleados(id) on delete restrict,
  constraint fk_folios_empleado_entrega
    foreign key (entregado_por_empleado_id) references public.empleados(id) on delete restrict,
  constraint ck_folios_cliente_nombre check (btrim(cliente_nombre) <> ''),
  constraint ck_folios_cliente_telefono check (btrim(cliente_telefono) <> ''),
  constraint ck_folios_marca check (btrim(marca) <> ''),
  constraint ck_folios_modelo check (btrim(modelo) <> ''),
  constraint ck_folios_descripcion check (btrim(descripcion_problema) <> ''),
  constraint ck_folios_entrega_consistente check (
    (entregado_por_empleado_id is null and entregado_en is null)
    or
    (entregado_por_empleado_id is not null and entregado_en is not null)
  ),
  constraint ck_folios_fechas check (actualizado_en >= creado_en),
  constraint ck_folios_fecha_entrega check (entregado_en is null or entregado_en >= creado_en)
);

-- -----------------------------------------------------------------------------
-- 5. Categorias de reparacion
-- -----------------------------------------------------------------------------

create table public.categorias_reparacion (
  id uuid primary key default gen_random_uuid(),
  nombre text not null,
  orden_visual smallint not null,

  constraint uq_categorias_reparacion_nombre unique (nombre),
  constraint uq_categorias_reparacion_orden unique (orden_visual),
  constraint ck_categorias_reparacion_nombre check (btrim(nombre) <> ''),
  constraint ck_categorias_reparacion_orden check (orden_visual > 0)
);

-- -----------------------------------------------------------------------------
-- 6. Tipos de reparacion
-- -----------------------------------------------------------------------------

create table public.tipos_reparacion (
  id uuid primary key default gen_random_uuid(),
  categoria_reparacion_id uuid not null,
  nombre text not null,
  orden_visual smallint not null,

  constraint fk_tipos_reparacion_categoria
    foreign key (categoria_reparacion_id)
    references public.categorias_reparacion(id)
    on delete restrict,
  constraint uq_tipos_reparacion_nombre
    unique (categoria_reparacion_id, nombre),
  constraint uq_tipos_reparacion_orden
    unique (categoria_reparacion_id, orden_visual),
  constraint ck_tipos_reparacion_nombre check (btrim(nombre) <> ''),
  constraint ck_tipos_reparacion_orden check (orden_visual > 0)
);

-- Los catalogos no se precargan aqui porque la documentacion actual muestra
-- ejemplos, pero no una lista completa y autoritativa de categorias y tipos.
-- Deben insertarse mediante una migracion de datos cuando se confirme esa lista.

-- -----------------------------------------------------------------------------
-- 7. Reparaciones: subfolios pertenecientes a un folio
-- -----------------------------------------------------------------------------

create table public.reparaciones (
  id uuid primary key default gen_random_uuid(),
  folio_id uuid not null,
  subfolio text not null,
  tipo_reparacion_id uuid not null,
  origen public.origen_reparacion not null,
  descripcion_problema text not null,
  diagnostico text,
  estado public.estado_reparacion not null default 'pendiente_cotizacion',
  creado_en timestamptz not null default now(),
  actualizado_en timestamptz not null default now(),

  constraint uq_reparaciones_subfolio unique (subfolio),
  constraint uq_reparaciones_id_folio unique (id, folio_id),
  constraint fk_reparaciones_folio
    foreign key (folio_id) references public.folios(id) on delete restrict,
  constraint fk_reparaciones_tipo
    foreign key (tipo_reparacion_id) references public.tipos_reparacion(id) on delete restrict,
  constraint ck_reparaciones_descripcion check (btrim(descripcion_problema) <> ''),
  constraint ck_reparaciones_fechas check (actualizado_en >= creado_en)
);

create function private.asignar_subfolio()
returns trigger
language plpgsql
volatile
set search_path = ''
as $$
declare
  v_folio text;
  v_base text;
  v_numero bigint;
  v_numero_texto text;
begin
  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended(new.folio_id::text, 0)
  );

  select f.folio
  into v_folio
  from public.folios as f
  where f.id = new.folio_id;

  if v_folio is null then
    raise exception 'El folio % no existe', new.folio_id;
  end if;

  select count(*) + 1
  into v_numero
  from public.reparaciones as r
  where r.folio_id = new.folio_id;

  v_base := pg_catalog.regexp_replace(v_folio, '^MF-', '');
  v_numero_texto := case
    when v_numero < 100 then pg_catalog.lpad(v_numero::text, 2, '0')
    else v_numero::text
  end;

  new.subfolio := 'REP-' || v_base || '-' || v_numero_texto;
  return new;
end;
$$;

revoke all on function private.asignar_subfolio() from public, anon, authenticated;

create trigger trg_reparaciones_asignar_subfolio
before insert on public.reparaciones
for each row execute function private.asignar_subfolio();

-- -----------------------------------------------------------------------------
-- 8. Estado fisico de la recepcion: maximo una fila por folio
-- -----------------------------------------------------------------------------

create table public.estados_fisicos_recepcion (
  id uuid primary key default gen_random_uuid(),
  folio_id uuid not null,
  danos_seleccionados text[] not null default '{}'::text[],
  observaciones text,
  creado_en timestamptz not null default now(),

  constraint uq_estados_fisicos_recepcion_folio unique (folio_id),
  constraint fk_estados_fisicos_recepcion_folio
    foreign key (folio_id) references public.folios(id) on delete restrict
);

-- -----------------------------------------------------------------------------
-- 9. Seguridad del dispositivo y cuentas: valores cifrados en Next.js
-- -----------------------------------------------------------------------------

create table public.seguridad_folios (
  id uuid primary key default gen_random_uuid(),
  folio_id uuid not null,

  pin_dispositivo_cifrado text,
  contrasena_dispositivo_cifrada text,
  patron_desbloqueo_cifrado text,
  usa_biometria boolean not null default false,
  notas_acceso_cifradas text,

  google_correo_cifrado text,
  google_contrasena_cifrada text,
  google_telefono_cifrado text,

  apple_id_cifrado text,
  apple_contrasena_cifrada text,
  apple_telefono_cifrado text,

  creado_en timestamptz not null default now(),
  actualizado_en timestamptz not null default now(),

  constraint uq_seguridad_folios_folio unique (folio_id),
  constraint fk_seguridad_folios_folio
    foreign key (folio_id) references public.folios(id) on delete restrict,
  constraint ck_seguridad_folios_fechas check (actualizado_en >= creado_en)
);

-- -----------------------------------------------------------------------------
-- 10. Fotografias: una fila por archivo y exactamente un padre
-- -----------------------------------------------------------------------------

create table public.fotografias (
  id uuid primary key default gen_random_uuid(),
  folio_id uuid,
  reparacion_id uuid,
  ruta_storage text not null,
  orden smallint not null,
  creado_en timestamptz not null default now(),

  constraint uq_fotografias_ruta_storage unique (ruta_storage),
  constraint fk_fotografias_folio
    foreign key (folio_id) references public.folios(id) on delete restrict,
  constraint fk_fotografias_reparacion
    foreign key (reparacion_id) references public.reparaciones(id) on delete restrict,
  constraint ck_fotografias_un_padre check (
    (folio_id is not null and reparacion_id is null)
    or
    (folio_id is null and reparacion_id is not null)
  ),
  constraint ck_fotografias_ruta check (btrim(ruta_storage) <> ''),
  constraint ck_fotografias_orden check (orden > 0)
);

create unique index uq_fotografias_folio_orden
  on public.fotografias (folio_id, orden)
  where folio_id is not null;

create unique index uq_fotografias_reparacion_orden
  on public.fotografias (reparacion_id, orden)
  where reparacion_id is not null;

-- El limite de cuatro fotografias se valida en la interfaz V1, como se acordo.

-- -----------------------------------------------------------------------------
-- 11. Estimaciones de IA: maximo una estimacion vigente por reparacion
-- -----------------------------------------------------------------------------

create table public.estimaciones_ia (
  id uuid primary key default gen_random_uuid(),
  reparacion_id uuid not null,
  monto_minimo numeric(12, 2) not null,
  monto_maximo numeric(12, 2) not null,
  nivel_confianza public.nivel_confianza_ia not null,
  creado_en timestamptz not null default now(),

  constraint uq_estimaciones_ia_reparacion unique (reparacion_id),
  constraint fk_estimaciones_ia_reparacion
    foreign key (reparacion_id) references public.reparaciones(id) on delete restrict,
  constraint ck_estimaciones_ia_monto_minimo check (monto_minimo >= 0),
  constraint ck_estimaciones_ia_rango check (monto_maximo >= monto_minimo)
);

-- -----------------------------------------------------------------------------
-- 12. Cotizaciones y unica recotizacion opcional por subfolio
-- -----------------------------------------------------------------------------

create table public.cotizaciones (
  id uuid primary key default gen_random_uuid(),
  reparacion_id uuid not null,
  cotizada_por_tecnico_id uuid not null,

  monto_refacciones numeric(12, 2) not null,
  monto_honorarios numeric(12, 2) not null,
  estado_cotizacion public.estado_respuesta_cotizacion not null default 'pendiente',
  creado_en timestamptz not null default now(),
  respondido_en timestamptz,

  monto_recotizacion numeric(12, 2),
  motivo_recotizacion text,
  estado_recotizacion public.estado_respuesta_cotizacion,
  recotizado_en timestamptz,
  recotizacion_respondida_en timestamptz,
  recotizada_por_tecnico_id uuid,

  constraint uq_cotizaciones_reparacion unique (reparacion_id),
  constraint fk_cotizaciones_reparacion
    foreign key (reparacion_id) references public.reparaciones(id) on delete restrict,
  constraint fk_cotizaciones_tecnico
    foreign key (cotizada_por_tecnico_id) references public.tecnicos(id) on delete restrict,
  constraint fk_cotizaciones_tecnico_recotizacion
    foreign key (recotizada_por_tecnico_id) references public.tecnicos(id) on delete restrict,
  constraint ck_cotizaciones_refacciones check (monto_refacciones >= 0),
  constraint ck_cotizaciones_honorarios check (monto_honorarios >= 0),
  constraint ck_cotizaciones_total check ((monto_refacciones + monto_honorarios) > 0),
  constraint ck_cotizaciones_respuesta_inicial check (
    (estado_cotizacion = 'pendiente' and respondido_en is null)
    or
    (estado_cotizacion in ('autorizada', 'rechazada') and respondido_en is not null)
  ),
  constraint ck_cotizaciones_fecha_respuesta check (
    respondido_en is null or respondido_en >= creado_en
  ),
  constraint ck_cotizaciones_recotizacion check (
    (
      monto_recotizacion is null
      and motivo_recotizacion is null
      and estado_recotizacion is null
      and recotizado_en is null
      and recotizacion_respondida_en is null
      and recotizada_por_tecnico_id is null
    )
    or
    (
      monto_recotizacion is not null
      and monto_recotizacion > 0
      and motivo_recotizacion is not null
      and btrim(motivo_recotizacion) <> ''
      and estado_recotizacion is not null
      and recotizado_en is not null
      and recotizada_por_tecnico_id is not null
      and recotizado_en >= creado_en
      and (
        (estado_recotizacion = 'pendiente' and recotizacion_respondida_en is null)
        or
        (
          estado_recotizacion in ('autorizada', 'rechazada')
          and recotizacion_respondida_en is not null
          and recotizacion_respondida_en >= recotizado_en
        )
      )
    )
  )
);

-- -----------------------------------------------------------------------------
-- 13. Pagos: como maximo un anticipo y una liquidacion por folio
-- -----------------------------------------------------------------------------

create table public.pagos (
  id uuid primary key default gen_random_uuid(),
  folio_id uuid not null,
  registrado_por_empleado_id uuid not null,
  tipo_pago public.tipo_pago not null,
  monto numeric(12, 2) not null,
  metodo_pago public.metodo_pago not null,
  creado_en timestamptz not null default now(),

  constraint uq_pagos_folio_tipo unique (folio_id, tipo_pago),
  constraint fk_pagos_folio
    foreign key (folio_id) references public.folios(id) on delete restrict,
  constraint fk_pagos_empleado
    foreign key (registrado_por_empleado_id) references public.empleados(id) on delete restrict,
  constraint ck_pagos_monto check (monto > 0)
);

-- -----------------------------------------------------------------------------
-- 14. Traslados: un movimiento individual por folio y direccion
-- -----------------------------------------------------------------------------

create table public.traslados (
  id uuid primary key default gen_random_uuid(),
  folio_id uuid not null,
  sucursal_id uuid not null,
  direccion public.direccion_traslado not null,
  enviado_en timestamptz not null default now(),
  recibido_en timestamptz,

  constraint uq_traslados_folio_direccion unique (folio_id, direccion),
  constraint fk_traslados_folio_sucursal
    foreign key (folio_id, sucursal_id)
    references public.folios(id, sucursal_id)
    on delete restrict,
  constraint ck_traslados_fechas check (
    recibido_en is null or recibido_en >= enviado_en
  )
);

-- -----------------------------------------------------------------------------
-- 15. Auditorias de empleados
-- -----------------------------------------------------------------------------

create table public.auditorias_empleados (
  id uuid primary key default gen_random_uuid(),
  empleado_id uuid not null,
  sucursal_id uuid not null,
  accion text not null,
  folio_id uuid not null,
  reparacion_id uuid,
  detalle text not null,
  creado_en timestamptz not null default now(),

  constraint fk_auditorias_empleados_empleado
    foreign key (empleado_id) references public.empleados(id) on delete restrict,
  constraint fk_auditorias_empleados_folio_sucursal
    foreign key (folio_id, sucursal_id)
    references public.folios(id, sucursal_id)
    on delete restrict,
  constraint fk_auditorias_empleados_reparacion_folio
    foreign key (reparacion_id, folio_id)
    references public.reparaciones(id, folio_id)
    on delete restrict,
  constraint ck_auditorias_empleados_accion check (btrim(accion) <> ''),
  constraint ck_auditorias_empleados_detalle check (btrim(detalle) <> '')
);

-- -----------------------------------------------------------------------------
-- 16. Auditorias de tecnicos
-- -----------------------------------------------------------------------------

create table public.auditorias_tecnicos (
  id uuid primary key default gen_random_uuid(),
  tecnico_id uuid not null,
  sucursal_id uuid not null,
  accion text not null,
  folio_id uuid not null,
  reparacion_id uuid,
  detalle text not null,
  creado_en timestamptz not null default now(),

  constraint fk_auditorias_tecnicos_tecnico
    foreign key (tecnico_id) references public.tecnicos(id) on delete restrict,
  constraint fk_auditorias_tecnicos_folio_sucursal
    foreign key (folio_id, sucursal_id)
    references public.folios(id, sucursal_id)
    on delete restrict,
  constraint fk_auditorias_tecnicos_reparacion_folio
    foreign key (reparacion_id, folio_id)
    references public.reparaciones(id, folio_id)
    on delete restrict,
  constraint ck_auditorias_tecnicos_accion check (btrim(accion) <> ''),
  constraint ck_auditorias_tecnicos_detalle check (btrim(detalle) <> '')
);

-- -----------------------------------------------------------------------------
-- Timestamps automaticos
-- -----------------------------------------------------------------------------

create function private.establecer_actualizado_en()
returns trigger
language plpgsql
volatile
set search_path = ''
as $$
begin
  new.actualizado_en := now();
  return new;
end;
$$;

revoke all on function private.establecer_actualizado_en() from public, anon, authenticated;

create trigger trg_sucursales_actualizado_en
before update on public.sucursales
for each row execute function private.establecer_actualizado_en();

create trigger trg_empleados_actualizado_en
before update on public.empleados
for each row execute function private.establecer_actualizado_en();

create trigger trg_tecnicos_actualizado_en
before update on public.tecnicos
for each row execute function private.establecer_actualizado_en();

create trigger trg_folios_actualizado_en
before update on public.folios
for each row execute function private.establecer_actualizado_en();

create trigger trg_reparaciones_actualizado_en
before update on public.reparaciones
for each row execute function private.establecer_actualizado_en();

create trigger trg_seguridad_folios_actualizado_en
before update on public.seguridad_folios
for each row execute function private.establecer_actualizado_en();

-- -----------------------------------------------------------------------------
-- Registros inmutables
-- -----------------------------------------------------------------------------

create function private.bloquear_modificacion()
returns trigger
language plpgsql
volatile
set search_path = ''
as $$
begin
  raise exception 'La tabla %.% es inmutable para UPDATE y DELETE', tg_table_schema, tg_table_name;
  return null;
end;
$$;

revoke all on function private.bloquear_modificacion() from public, anon, authenticated;
grant execute on function private.asignar_subfolio() to service_role;
grant execute on function private.establecer_actualizado_en() to service_role;
grant execute on function private.bloquear_modificacion() to service_role;

create trigger trg_categorias_reparacion_inmutables
before update or delete on public.categorias_reparacion
for each row execute function private.bloquear_modificacion();

create trigger trg_tipos_reparacion_inmutables
before update or delete on public.tipos_reparacion
for each row execute function private.bloquear_modificacion();

create trigger trg_auditorias_empleados_inmutables
before update or delete on public.auditorias_empleados
for each row execute function private.bloquear_modificacion();

create trigger trg_auditorias_tecnicos_inmutables
before update or delete on public.auditorias_tecnicos
for each row execute function private.bloquear_modificacion();

-- -----------------------------------------------------------------------------
-- Indices V1
-- -----------------------------------------------------------------------------

create index idx_folios_sucursal_estado_actualizado
  on public.folios (sucursal_id, estado_global, actualizado_en desc);

create index idx_folios_estado_creado
  on public.folios (estado_global, creado_en desc);

create index idx_reparaciones_folio
  on public.reparaciones (folio_id);

create index idx_reparaciones_tipo
  on public.reparaciones (tipo_reparacion_id);

create index idx_reparaciones_estado_actualizado
  on public.reparaciones (estado, actualizado_en desc);

create index idx_tipos_reparacion_categoria
  on public.tipos_reparacion (categoria_reparacion_id);

create index idx_fotografias_folio
  on public.fotografias (folio_id)
  where folio_id is not null;

create index idx_fotografias_reparacion
  on public.fotografias (reparacion_id)
  where reparacion_id is not null;

create index idx_traslados_sucursal_direccion_recibido
  on public.traslados (sucursal_id, direccion, recibido_en);

create index idx_auditorias_empleados_empleado_creado
  on public.auditorias_empleados (empleado_id, creado_en desc);

create index idx_auditorias_empleados_folio_creado
  on public.auditorias_empleados (folio_id, creado_en desc);

create index idx_auditorias_tecnicos_tecnico_creado
  on public.auditorias_tecnicos (tecnico_id, creado_en desc);

create index idx_auditorias_tecnicos_folio_creado
  on public.auditorias_tecnicos (folio_id, creado_en desc);

create index idx_pagos_empleado_creado
  on public.pagos (registrado_por_empleado_id, creado_en desc);

create index idx_cotizaciones_tecnico_creado
  on public.cotizaciones (cotizada_por_tecnico_id, creado_en desc);

-- -----------------------------------------------------------------------------
-- Helpers de RLS basados en app_metadata
-- -----------------------------------------------------------------------------

create function private.es_admin_mfa()
returns boolean
language sql
stable
set search_path = ''
as $$
  select coalesce(
    (select auth.uid()) is not null
    and ((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin'
    and ((select auth.jwt()) ->> 'aal') = 'aal2',
    false
  );
$$;

create function private.es_taller()
returns boolean
language sql
stable
set search_path = ''
as $$
  select coalesce(
    (select auth.uid()) is not null
    and ((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'taller',
    false
  );
$$;

revoke all on function private.es_admin_mfa() from public, anon;
revoke all on function private.es_taller() from public, anon;
grant execute on function private.es_admin_mfa() to authenticated;
grant execute on function private.es_taller() to authenticated;

-- -----------------------------------------------------------------------------
-- RLS en todas las tablas expuestas
-- -----------------------------------------------------------------------------

alter table public.sucursales enable row level security;
alter table public.empleados enable row level security;
alter table public.tecnicos enable row level security;
alter table public.folios enable row level security;
alter table public.categorias_reparacion enable row level security;
alter table public.tipos_reparacion enable row level security;
alter table public.reparaciones enable row level security;
alter table public.estados_fisicos_recepcion enable row level security;
alter table public.seguridad_folios enable row level security;
alter table public.fotografias enable row level security;
alter table public.estimaciones_ia enable row level security;
alter table public.cotizaciones enable row level security;
alter table public.pagos enable row level security;
alter table public.traslados enable row level security;
alter table public.auditorias_empleados enable row level security;
alter table public.auditorias_tecnicos enable row level security;

revoke all on table
  public.sucursales,
  public.empleados,
  public.tecnicos,
  public.folios,
  public.categorias_reparacion,
  public.tipos_reparacion,
  public.reparaciones,
  public.estados_fisicos_recepcion,
  public.seguridad_folios,
  public.fotografias,
  public.estimaciones_ia,
  public.cotizaciones,
  public.pagos,
  public.traslados,
  public.auditorias_empleados,
  public.auditorias_tecnicos
from anon, authenticated;

grant all privileges on table
  public.sucursales,
  public.empleados,
  public.tecnicos,
  public.folios,
  public.categorias_reparacion,
  public.tipos_reparacion,
  public.reparaciones,
  public.estados_fisicos_recepcion,
  public.seguridad_folios,
  public.fotografias,
  public.estimaciones_ia,
  public.cotizaciones,
  public.pagos,
  public.traslados,
  public.auditorias_empleados,
  public.auditorias_tecnicos
to service_role;

-- La interfaz nunca recibe PIN/NIP hasheados.
grant select (id, nombre, direccion, activo, creado_en, actualizado_en)
  on public.sucursales to authenticated;

grant select (id, nombre_completo, activo, creado_en, actualizado_en)
  on public.empleados to authenticated;

grant select (id, nombre_completo, activo, creado_en, actualizado_en)
  on public.tecnicos to authenticated;

grant select on table
  public.folios,
  public.categorias_reparacion,
  public.tipos_reparacion,
  public.reparaciones,
  public.estados_fisicos_recepcion,
  public.fotografias,
  public.estimaciones_ia,
  public.cotizaciones,
  public.pagos,
  public.traslados,
  public.auditorias_empleados,
  public.auditorias_tecnicos
to authenticated;

-- No se concede acceso directo a seguridad_folios.
-- Next.js cifra/descifra y devuelve solamente los datos permitidos.

-- Sucursales: admin y taller pueden consultar los datos no sensibles.
create policy sucursales_select_admin_taller
on public.sucursales
for select
to authenticated
using ((select private.es_admin_mfa()) or (select private.es_taller()));

-- Empleados: solamente el administrador.
create policy empleados_select_admin
on public.empleados
for select
to authenticated
using ((select private.es_admin_mfa()));

-- Tecnicos: administrador y taller, sin exponer nip_hash.
create policy tecnicos_select_admin_taller
on public.tecnicos
for select
to authenticated
using ((select private.es_admin_mfa()) or (select private.es_taller()));

-- Informacion operativa visible para administrador y taller.
create policy folios_select_admin_taller
on public.folios
for select
to authenticated
using ((select private.es_admin_mfa()) or (select private.es_taller()));

create policy categorias_select_admin_taller
on public.categorias_reparacion
for select
to authenticated
using ((select private.es_admin_mfa()) or (select private.es_taller()));

create policy tipos_select_admin_taller
on public.tipos_reparacion
for select
to authenticated
using ((select private.es_admin_mfa()) or (select private.es_taller()));

create policy reparaciones_select_admin_taller
on public.reparaciones
for select
to authenticated
using ((select private.es_admin_mfa()) or (select private.es_taller()));

create policy estados_fisicos_select_admin_taller
on public.estados_fisicos_recepcion
for select
to authenticated
using ((select private.es_admin_mfa()) or (select private.es_taller()));

create policy fotografias_select_admin_taller
on public.fotografias
for select
to authenticated
using ((select private.es_admin_mfa()) or (select private.es_taller()));

create policy cotizaciones_select_admin_taller
on public.cotizaciones
for select
to authenticated
using ((select private.es_admin_mfa()) or (select private.es_taller()));

create policy traslados_select_admin_taller
on public.traslados
for select
to authenticated
using ((select private.es_admin_mfa()) or (select private.es_taller()));

create policy auditorias_tecnicos_select_admin_taller
on public.auditorias_tecnicos
for select
to authenticated
using ((select private.es_admin_mfa()) or (select private.es_taller()));

-- Datos exclusivos del administrador.
create policy estimaciones_ia_select_admin
on public.estimaciones_ia
for select
to authenticated
using ((select private.es_admin_mfa()));

create policy pagos_select_admin
on public.pagos
for select
to authenticated
using ((select private.es_admin_mfa()));

create policy auditorias_empleados_select_admin
on public.auditorias_empleados
for select
to authenticated
using ((select private.es_admin_mfa()));

-- La secret key del servidor conserva acceso total y omite RLS.
-- El servidor debe validar rol, sucursal, PIN/NIP y reglas del flujo antes de escribir.

comment on table public.folios is
  'Recepcion general e independiente de un cliente y su equipo.';

comment on table public.reparaciones is
  'Subfolios o reparaciones individuales pertenecientes a un folio.';

comment on table public.fotografias is
  'Metadatos de fotografias de recepcion o reparacion; exactamente un padre.';

comment on table public.seguridad_folios is
  'Datos cifrados del dispositivo y cuentas; acceso solamente desde Next.js.';

comment on table public.traslados is
  'Movimientos individuales de un folio entre su sucursal y el taller unico.';


-- Configuracion externa necesaria en Supabase Storage:
--   1. Crear un bucket PUBLICO llamado "fotografias".
--   2. No crear politicas de listado, carga, actualizacion o borrado para clientes.
--   3. Realizar esas operaciones desde Next.js con la secret key.
--   4. Guardar cada objeto con un nombre UUID y persistir su ruta en fotografias.
--
-- Reglas deliberadamente gestionadas por la aplicacion V1:
--   * Maximo 4 fotografias de recepcion y 4 por reparacion.
--   * Transiciones permitidas de estados globales y de reparacion.
--   * Calculo de saldo, anticipo minimo del 50% y liquidacion.
--   * Coherencia entre fuente_identificacion y producto_externo_id.
--   * Sincronizacion de folios.actualizado_en al modificar datos relacionados.
--   * Insercion atomica del cambio operativo y su auditoria correspondiente.
