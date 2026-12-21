-- MarcelFix · 009. Compatibilidad de evaluación y lectura del estado de activación.
begin;
set local lock_timeout='5s';
set local search_path='';

create function private.motor_ganancias_activo_v1()
returns boolean language sql stable security definer set search_path='' as $$
  select exists(select 1 from private.configuracion_ganancias where id=1 and activado_en is not null);
$$;
create function public.motor_ganancias_activo_v1()
returns boolean language sql stable security invoker set search_path='' as $$
  select private.motor_ganancias_activo_v1();
$$;
revoke all on function public.motor_ganancias_activo_v1,private.motor_ganancias_activo_v1 from public,anon,authenticated;
grant execute on function public.motor_ganancias_activo_v1,private.motor_ganancias_activo_v1 to service_role;

-- No reconstruir un desglose histórico a partir de un único total.
-- Si existe al menos uno, mantener la suma automática por trigger del bloque 007.
-- En instalaciones limpias la misma suma es una columna generada almacenada.
do $$
declare
  vista text;
  respuesta text;
  desglose text;
begin
  lock table public.cotizaciones in access exclusive mode;
  -- Preservar también la API anterior durante la configuración si existe operación previa.
  if exists(select 1 from public.folios) or exists(select 1 from public.cotizaciones) then
    raise notice 'MarcelFix conserva los importes existentes y calcula los nuevos por trigger.';
    return;
  end if;
  select pg_get_viewdef('public.folios_pendientes_envio_taller_v1'::regclass,true) into strict vista;
  select pg_get_constraintdef(oid) into strict respuesta from pg_constraint
    where conrelid='public.cotizaciones'::regclass and conname='ck_cotizaciones_recotizacion';
  select pg_get_constraintdef(oid) into strict desglose from pg_constraint
    where conrelid='public.cotizaciones'::regclass and conname='ck_cotizaciones_adicionales';
  drop view public.folios_pendientes_envio_taller_v1;
  drop trigger trg_sumar_adicional on public.cotizaciones;
  alter table public.cotizaciones drop constraint ck_cotizaciones_recotizacion,
    drop constraint ck_cotizaciones_adicionales, drop column monto_recotizacion;
  alter table public.cotizaciones add column monto_recotizacion numeric(12,2)
    generated always as (monto_refacciones_adicionales+monto_honorarios_adicionales) stored;
  execute 'alter table public.cotizaciones add constraint ck_cotizaciones_recotizacion '||respuesta;
  execute 'alter table public.cotizaciones add constraint ck_cotizaciones_adicionales '||desglose;
  execute 'create view public.folios_pendientes_envio_taller_v1 with (security_invoker=true) as '||vista;
  revoke all on public.folios_pendientes_envio_taller_v1 from public,anon,authenticated,service_role;
  grant select on public.folios_pendientes_envio_taller_v1 to service_role;
end;
$$;
comment on column public.cotizaciones.monto_recotizacion is 'Adicional técnico total. La venta se obtiene de la condición comercial histórica.';

create function private.detalle_ganancia_v1(p_reparacion uuid)
returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
  if auth.uid() is null or not private.es_admin_mfa() then raise exception 'MF_ADMIN_MFA' using errcode='42501'; end if;
  return (select to_jsonb(c) from private.cotizaciones_comerciales c where c.reparacion_id=p_reparacion);
end;
$$;
create function public.detalle_ganancia_v1(p_reparacion uuid)
returns jsonb language sql stable security invoker set search_path='' as $$
  select private.detalle_ganancia_v1(p_reparacion);
$$;
revoke all on function public.detalle_ganancia_v1,private.detalle_ganancia_v1 from public,anon,service_role;
grant execute on function public.detalle_ganancia_v1,private.detalle_ganancia_v1 to authenticated;
commit;
