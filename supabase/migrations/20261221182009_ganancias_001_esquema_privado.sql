-- MarcelFix · 001. Ampliación compatible con las operaciones anteriores a la V1.
-- Requiere PostgreSQL 15+ (proyecto en 17). Sin tarifas, activación ni limpieza de datos.
begin;
set local lock_timeout = '5s';
set local search_path = '';

create type private.metodo_calculo_ganancia as enum ('fijo', 'porcentaje', 'formula');
create type private.base_porcentaje_ganancia as enum ('honorarios', 'costo_total');
create type private.alcance_regla_ganancia as enum ('general', 'subcategoria', 'marca', 'modelo');
create type private.accion_auditoria_ganancia as enum (
  'CREAR_REGLA', 'MODIFICAR_REGLA', 'DESACTIVAR_REGLA', 'REACTIVAR_REGLA', 'ACTIVAR_MOTOR'
);

-- Una sola validación para la regla editable y la copia histórica. NULL nunca
-- debe aprobar un CHECK por accidente. NaN es mayor que todo numeric finito.
create function private.parametros_ganancia_validos_v1(
  metodo private.metodo_calculo_ganancia, base private.base_porcentaje_ganancia,
  monto numeric, tasa numeric, piso numeric, tope numeric
) returns boolean language sql immutable parallel safe set search_path = '' as $$
  select (
    (monto is null or (monto between 0 and 9999999999.99 and monto = round(monto, 2)))
    and (tasa is null or (tasa between 0 and 999.9999 and tasa = round(tasa, 4)))
    and (piso is null or (piso between 0 and 9999999999.99 and piso = round(piso, 2)))
    and (tope is null or (tope between 0.01 and 9999999999.99 and tope = round(tope, 2)))
    and (piso is null or tope is null or piso <= tope)
    and ((coalesce(tasa, 0) > 0) = (base is not null))
    and case metodo
      when 'fijo' then monto is not null and tasa is null and piso is null and tope is null
      when 'porcentaje' then monto is null and tasa > 0 and piso is null and tope is null
      when 'formula' then coalesce(monto, 0) > 0 or coalesce(tasa, 0) > 0
      else false end
  ) is true;
$$;

alter table public.modelos_catalogo
  add constraint uq_modelos_catalogo_id_marca unique (id, marca_id);

create table private.reglas_ganancias (
  id uuid primary key default gen_random_uuid(),
  tipo_reparacion_id uuid references public.tipos_reparacion(id) on delete restrict,
  marca_id uuid references public.marcas_catalogo(id) on delete restrict,
  modelo_id uuid,
  metodo_calculo private.metodo_calculo_ganancia not null,
  base_porcentaje private.base_porcentaje_ganancia,
  monto_base numeric(12,2),
  porcentaje numeric(7,4),
  ganancia_minima numeric(12,2),
  ganancia_maxima numeric(12,2),
  activo boolean not null default true,
  creado_en timestamptz not null default now(),
  actualizado_en timestamptz not null default now(),
  constraint fk_ganancias_modelo_marca foreign key (modelo_id, marca_id)
    references public.modelos_catalogo(id, marca_id) on delete restrict,
  constraint uq_ganancias_destino unique nulls not distinct (tipo_reparacion_id, marca_id, modelo_id),
  constraint ck_ganancias_destino check (
    (modelo_id is null or marca_id is not null)
    and (marca_id is null or tipo_reparacion_id is not null)
    and (activo or marca_id is not null)
  ),
  constraint ck_ganancias_parametros check (private.parametros_ganancia_validos_v1(
    metodo_calculo, base_porcentaje, monto_base, porcentaje, ganancia_minima, ganancia_maxima)),
  constraint ck_ganancias_fechas check (actualizado_en >= creado_en)
);
create index ix_ganancias_marca_modelo on private.reglas_ganancias(marca_id, modelo_id)
  where marca_id is not null;

create table private.configuracion_ganancias (
  id smallint primary key default 1 check (id = 1),
  activado_en timestamptz
);
insert into private.configuracion_ganancias(id) values (1);

create table private.cotizaciones_comerciales (
  reparacion_id uuid primary key references public.reparaciones(id) on delete restrict,
  regla_ganancia_id uuid not null references private.reglas_ganancias(id) on delete restrict,
  alcance_aplicado private.alcance_regla_ganancia not null,
  version_calculo smallint not null default 1 check (version_calculo = 1),
  metodo_calculo private.metodo_calculo_ganancia not null,
  base_porcentaje private.base_porcentaje_ganancia,
  monto_base numeric(12,2),
  porcentaje numeric(7,4),
  ganancia_minima numeric(12,2),
  ganancia_maxima numeric(12,2),
  ganancia_inicial numeric(20,8),
  precio_comercial_inicial numeric(12,2),
  ganancia_recotizada numeric(20,8),
  precio_comercial_recotizado numeric(12,2),
  congelado_en timestamptz not null,
  constraint ck_comercial_parametros check (private.parametros_ganancia_validos_v1(
    metodo_calculo, base_porcentaje, monto_base, porcentaje, ganancia_minima, ganancia_maxima)),
  constraint ck_comercial_inicial check (
    (ganancia_inicial is null) = (precio_comercial_inicial is null)
    and (precio_comercial_inicial is null or (
      precio_comercial_inicial between 1 and 9999999999
      and precio_comercial_inicial = ceil(precio_comercial_inicial)
      and ganancia_inicial >= 0 and ganancia_inicial < precio_comercial_inicial))
  ),
  constraint ck_comercial_recotizada check (
    (ganancia_recotizada is null) = (precio_comercial_recotizado is null)
    and (precio_comercial_recotizado is null or (
      precio_comercial_inicial is not null
      and precio_comercial_recotizado between precio_comercial_inicial and 9999999999
      and precio_comercial_recotizado = ceil(precio_comercial_recotizado)
      and ganancia_recotizada >= ganancia_inicial and ganancia_recotizada < precio_comercial_recotizado))
  )
);
create index ix_comerciales_regla on private.cotizaciones_comerciales(regla_ganancia_id);

create table private.auditorias_ganancias (
  id uuid primary key default gen_random_uuid(),
  accion private.accion_auditoria_ganancia not null,
  regla_ganancia_id uuid references private.reglas_ganancias(id) on delete restrict,
  valores_anteriores jsonb,
  valores_nuevos jsonb not null,
  creado_en timestamptz not null default clock_timestamp(),
  constraint ck_historial_regla check ((accion = 'ACTIVAR_MOTOR') = (regla_ganancia_id is null)),
  constraint ck_historial_valores check (
    (accion = 'CREAR_REGLA') = (valores_anteriores is null)
    and (valores_anteriores is null or jsonb_typeof(valores_anteriores) = 'object')
    and jsonb_typeof(valores_nuevos) = 'object'
    and valores_anteriores is distinct from valores_nuevos
  )
);
create index ix_auditorias_ganancias_fecha on private.auditorias_ganancias(creado_en desc, id desc);
create index ix_auditorias_ganancias_regla on private.auditorias_ganancias(regla_ganancia_id);
create trigger trg_ganancias_historial_inmutable before update or delete on private.auditorias_ganancias
  for each row execute function private.bloquear_modificacion();
create trigger trg_ganancias_conservar_configuracion before delete on private.configuracion_ganancias
  for each row execute function private.bloquear_modificacion();
create trigger trg_ganancias_conservar_reglas before delete on private.reglas_ganancias
  for each row execute function private.bloquear_modificacion();

-- Los dos NULL identifican ausencia de desglose, incluso en históricos. No
-- convertir monto_recotizacion en columna generada hasta retirar sus escritores.
alter table public.cotizaciones
  add column monto_refacciones_adicionales numeric(12,2),
  add column monto_honorarios_adicionales numeric(12,2),
  add constraint ck_cotizaciones_adicionales check (
    (monto_refacciones_adicionales is null and monto_honorarios_adicionales is null)
    or (monto_refacciones_adicionales is not null and monto_honorarios_adicionales is not null
      and monto_recotizacion is not null
      and monto_refacciones_adicionales between 0 and 9999999999.99
      and monto_honorarios_adicionales between 0 and 9999999999.99
      and monto_recotizacion = monto_refacciones_adicionales + monto_honorarios_adicionales
      and monto_recotizacion > 0)
  );

alter table private.reglas_ganancias enable row level security;
alter table private.configuracion_ganancias enable row level security;
alter table private.cotizaciones_comerciales enable row level security;
alter table private.auditorias_ganancias enable row level security;
revoke all on private.reglas_ganancias, private.configuracion_ganancias,
  private.cotizaciones_comerciales, private.auditorias_ganancias
  from public, anon, authenticated, service_role;
revoke all on function private.parametros_ganancia_validos_v1 from public, anon, authenticated, service_role;
revoke all on type private.metodo_calculo_ganancia, private.base_porcentaje_ganancia,
  private.alcance_regla_ganancia, private.accion_auditoria_ganancia from public, anon, authenticated, service_role;

comment on table private.cotizaciones_comerciales is 'Una regla congelada por subfolio. Precios de venta en MXN por trabajo.';
comment on column private.cotizaciones_comerciales.ganancia_inicial is 'Ganancia con límites, antes de redondear la venta.';
comment on table private.configuracion_ganancias is 'Una fila. NULL mantiene el motor pendiente de activación.';
comment on column public.cotizaciones.monto_recotizacion is 'Total técnico adicional. Los históricos pueden carecer de desglose.';
commit;
