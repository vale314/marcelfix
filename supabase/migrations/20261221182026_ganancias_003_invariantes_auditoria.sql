-- MarcelFix · 003. Auditoría dentro de la transacción. No se guarda identidad del administrador.
begin;
set local search_path = '';
set local lock_timeout = '5s';

create function private.proteger_ganancias_v1()
returns trigger language plpgsql set search_path = '' as $$
begin
  if tg_table_name='configuracion_ganancias' then
    if old.activado_en is not null or new.activado_en is null or new.id <> old.id
      then raise exception 'MF_ACTIVACION_PERMANENTE'; end if;
    -- Serializar las altas del catálogo con la comprobación final.
    lock table public.tipos_reparacion in share mode;
    if not exists(select 1 from private.reglas_ganancias where tipo_reparacion_id is null and activo)
      or exists(select 1 from public.tipos_reparacion t where not exists (
        select 1 from private.reglas_ganancias g where g.tipo_reparacion_id=t.id
          and g.marca_id is null and g.activo))
      then raise exception 'MF_COBERTURA_INCOMPLETA'; end if;
    new.activado_en := clock_timestamp();
  elsif tg_table_name='reglas_ganancias' then
    if (new.id,new.tipo_reparacion_id,new.marca_id,new.modelo_id,new.creado_en) is distinct from
       (old.id,old.tipo_reparacion_id,old.marca_id,old.modelo_id,old.creado_en)
      then raise exception 'MF_DESTINO_INMUTABLE'; end if;
    new.actualizado_en := old.actualizado_en;
    if new is not distinct from old then return null; end if;
    if new.activo <> old.activo and (to_jsonb(new)-'activo') <> (to_jsonb(old)-'activo')
      then raise exception 'MF_CAMBIO_ESTADO_SEPARADO'; end if;
    new.actualizado_en := greatest(clock_timestamp(),old.actualizado_en+interval '1 microsecond');
  else
    if (to_jsonb(new) - array['ganancia_inicial','precio_comercial_inicial','ganancia_recotizada','precio_comercial_recotizado'])
      is distinct from (to_jsonb(old) - array['ganancia_inicial','precio_comercial_inicial','ganancia_recotizada','precio_comercial_recotizado'])
      or (old.precio_comercial_inicial is not null and
        (new.ganancia_inicial,new.precio_comercial_inicial) is distinct from
        (old.ganancia_inicial,old.precio_comercial_inicial))
      or (old.precio_comercial_recotizado is not null and
        (new.ganancia_recotizada,new.precio_comercial_recotizado) is distinct from
        (old.ganancia_recotizada,old.precio_comercial_recotizado))
      or (new.precio_comercial_recotizado is not null and old.precio_comercial_inicial is null)
      then raise exception 'MF_PRECIO_HISTORICO'; end if;
  end if;
  return new;
end;
$$;

create function private.auditar_ganancias_v1()
returns trigger language plpgsql set search_path = '' as $$
declare
  accion private.accion_auditoria_ganancia;
  regla uuid;
  nombres jsonb;
  anterior jsonb;
  siguiente jsonb;
begin
  if tg_table_name='configuracion_ganancias' then
    accion:='ACTIVAR_MOTOR';
    anterior:=to_jsonb(old);
    siguiente:=to_jsonb(new) || '{"activacion_confirmada":true}'::jsonb;
  else
    regla:=new.id;
    if tg_op='INSERT' then accion:='CREAR_REGLA';
    elsif old.activo and not new.activo then accion:='DESACTIVAR_REGLA';
    elsif not old.activo and new.activo then accion:='REACTIVAR_REGLA';
    else accion:='MODIFICAR_REGLA'; end if;
    nombres:=jsonb_build_object(
      'tipo',(select nombre from public.tipos_reparacion where id=new.tipo_reparacion_id),
      'marca',(select nombre from public.marcas_catalogo where id=new.marca_id),
      'modelo',(select nombre from public.modelos_catalogo where id=new.modelo_id)
    );
    if tg_op='UPDATE' then anterior:=to_jsonb(old)||nombres; end if;
    siguiente:=to_jsonb(new)||nombres;
    if accion in ('CREAR_REGLA','MODIFICAR_REGLA') then
      siguiente:=siguiente || jsonb_build_object(
        'cero_confirmado',coalesce(current_setting('marcelfix.confirma_cero',true),'')='si',
        'tasa_confirmada',coalesce(current_setting('marcelfix.confirma_tasa',true),'')='si'
      );
    end if;
  end if;
  insert into private.auditorias_ganancias(accion,regla_ganancia_id,valores_anteriores,valores_nuevos)
  values(accion,regla,anterior,siguiente);
  return new;
end;
$$;

revoke all on function private.proteger_ganancias_v1,private.auditar_ganancias_v1
  from public,anon,authenticated,service_role;

create trigger trg_regla_proteger before update on private.reglas_ganancias
  for each row execute function private.proteger_ganancias_v1();
create trigger trg_configuracion_proteger before update on private.configuracion_ganancias
  for each row execute function private.proteger_ganancias_v1();
create trigger trg_comercial_proteger before update on private.cotizaciones_comerciales
  for each row execute function private.proteger_ganancias_v1();
create trigger trg_comercial_conservar before delete on private.cotizaciones_comerciales
  for each row execute function private.bloquear_modificacion();
create trigger trg_regla_auditar after insert or update on private.reglas_ganancias
  for each row execute function private.auditar_ganancias_v1();
create trigger trg_configuracion_auditar after update on private.configuracion_ganancias
  for each row execute function private.auditar_ganancias_v1();
commit;
