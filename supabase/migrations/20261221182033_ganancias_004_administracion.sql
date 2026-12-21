-- MarcelFix · 004. API del administrador. El JWT se comprueba también en PostgreSQL.
begin;
set local search_path = '';
set local lock_timeout = '5s';

-- Este único punto privilegiado no está en el esquema expuesto. Se concede a
-- authenticated a través de envolturas invoker. Todas las ramas requieren MFA.
create function private.administrar_ganancias_v1(op text, p jsonb)
returns jsonb language plpgsql security definer set search_path = '' set lock_timeout = '5s' as $$
declare
  r private.reglas_ganancias; previo private.reglas_ganancias;
  datos jsonb; resp jsonb; cantidad integer; pagina integer;
  regla_id uuid; tipo uuid; marca uuid; modelo uuid;
  cero boolean; alta boolean; instante timestamptz;
begin
  if auth.uid() is null or not private.es_admin_mfa() then
    raise exception 'MF_ADMIN_MFA' using errcode='42501';
  end if;
  if jsonb_typeof(p) is distinct from 'object' then raise exception 'MF_SOLICITUD_INVALIDA'; end if;
  pagina:=greatest(1,least(100000,coalesce((p->>'pagina')::int,1)));
  tipo:=(p->>'tipo_reparacion_id')::uuid;
  marca:=(p->>'marca_id')::uuid;
  modelo:=(p->>'modelo_id')::uuid;
  regla_id:=(p->>'id')::uuid;

  if op='config' then
    select jsonb_build_object('activado_en',c.activado_en,
      'general',(select to_jsonb(g) from private.reglas_ganancias g where g.tipo_reparacion_id is null),
      'tipos',coalesce((select jsonb_agg(jsonb_build_object('id',t.id,'nombre',t.nombre,
          'categoria',cat.nombre,'regla',to_jsonb(g),'excepciones',
          (select count(*) from private.reglas_ganancias x where x.tipo_reparacion_id=t.id and x.marca_id is not null))
          order by cat.orden_visual,t.orden_visual,t.id)
        from public.tipos_reparacion t join public.categorias_reparacion cat on cat.id=t.categoria_reparacion_id
        left join private.reglas_ganancias g on g.tipo_reparacion_id=t.id and g.marca_id is null and g.activo),
        '[]'::jsonb)) into strict resp from private.configuracion_ganancias c where c.id=1;
    return resp;
  elsif op='reglas' then
    with datos_reglas as (
      select g.*,b.nombre as marca,m.nombre as modelo,t.nombre as tipo
      from private.reglas_ganancias g left join public.marcas_catalogo b on b.id=g.marca_id
      left join public.modelos_catalogo m on m.id=g.modelo_id
      left join public.tipos_reparacion t on t.id=g.tipo_reparacion_id
      where (tipo is null or g.tipo_reparacion_id=tipo)
        and (marca is null or g.marca_id=marca) and (modelo is null or g.modelo_id=modelo)
        and (p->>'categoria_id' is null or t.categoria_reparacion_id=(p->>'categoria_id')::uuid)
        and (p->>'activo' is null or g.activo=(p->>'activo')::boolean)
        and (not coalesce((p->>'excepciones')::boolean,false) or g.marca_id is not null)
    )
    select jsonb_build_object('total',(select count(*) from datos_reglas),
      'filas',coalesce((select jsonb_agg(to_jsonb(f)) from (
        select * from datos_reglas d order by d.tipo,d.marca,d.modelo nulls first,d.id
        limit 25 offset (pagina-1)*25) f),'[]'::jsonb)) into resp;
    return resp;
  elsif op='historial' then
    with eventos as (
      select * from private.auditorias_ganancias a
      where (p->>'accion' is null or a.accion::text=p->>'accion')
        and (p->>'desde' is null or a.creado_en >= ((p->>'desde')::date::timestamp at time zone 'America/Mexico_City'))
        and (p->>'hasta' is null or a.creado_en < (((p->>'hasta')::date+1)::timestamp at time zone 'America/Mexico_City'))
    )
    select jsonb_build_object('total',(select count(*) from eventos),
      'filas',coalesce((select jsonb_agg(to_jsonb(f)) from (
        select * from eventos order by creado_en desc,id desc limit 25 offset (pagina-1)*25) f),'[]'::jsonb))
      into resp;
    return resp;
  elsif op='simular' then
    datos:=case when p ? 'regla' then p->'regla' else private.resolver_regla_ganancia_v1(tipo,modelo) end;
    if jsonb_typeof(p->'refacciones') is distinct from 'number'
      or jsonb_typeof(p->'honorarios') is distinct from 'number' then raise exception 'MF_COSTOS_INVALIDOS'; end if;
    return private.calcular_precio_comercial_v1(datos,(p->>'refacciones')::numeric,(p->>'honorarios')::numeric)
      || jsonb_build_object('alcance_aplicado',datos->>'alcance_aplicado');
  end if;

  -- El orden común evita que una activación se cruce con dos cambios de regla.
  select activado_en into strict instante from private.configuracion_ganancias where id=1 for update;
  if op='activar' then
    if p->'confirmar' is distinct from 'true'::jsonb then raise exception 'MF_CONFIRMAR_ACTIVACION'; end if;
    if instante is null then
      update private.configuracion_ganancias set activado_en=clock_timestamp() where id=1
        returning activado_en into instante;
    end if;
    return jsonb_build_object('activado_en',instante);
  end if;
  if regla_id is not null then
    select * into previo from private.reglas_ganancias where id=regla_id for update;
    if not found or previo.actualizado_en is distinct from (p->>'actualizado_en')::timestamptz
      then raise exception 'MF_REGLA_DESACTUALIZADA'; end if;
  end if;
  if op='estado' then
    if previo.marca_id is null or jsonb_typeof(p->'activo') is distinct from 'boolean'
      then raise exception 'MF_ESTADO_INVALIDO'; end if;
    if previo.activo=(p->>'activo')::boolean then return to_jsonb(previo); end if;
    if not previo.activo and (not exists(select 1 from public.marcas_catalogo where id=previo.marca_id and activo)
       or (previo.modelo_id is not null and not exists(select 1 from public.modelos_catalogo where id=previo.modelo_id and activo)))
      then raise exception 'MF_CATALOGO_INVALIDO'; end if;
    update private.reglas_ganancias set activo=(p->>'activo')::boolean where id=regla_id returning * into r;
    return to_jsonb(r);
  end if;
  if op is distinct from 'guardar' then raise exception 'MF_SOLICITUD_INVALIDA'; end if;
  if (marca is not null and (tipo is null or not exists(select 1 from public.marcas_catalogo where id=marca and activo)))
     or (modelo is not null and not exists(select 1 from public.modelos_catalogo where id=modelo and marca_id=marca and activo))
     or (tipo is not null and not exists(select 1 from public.tipos_reparacion where id=tipo))
    then raise exception 'MF_CATALOGO_INVALIDO'; end if;
  datos:=private.validar_regla_ganancia_v1(p);
  select * into r from jsonb_populate_record(null::private.reglas_ganancias,datos);
  cero:=coalesce(r.monto_base,0)=0 and coalesce(r.ganancia_minima,0)=0
    and (r.metodo_calculo='fijo' or r.base_porcentaje='honorarios');
  alta:=coalesce(r.porcentaje,0)>100;
  if cero and p->'confirmar_cero' is distinct from 'true'::jsonb then raise exception 'MF_CONFIRMAR_CERO'; end if;
  if alta and p->'confirmar_tasa' is distinct from 'true'::jsonb then raise exception 'MF_CONFIRMAR_TASA'; end if;
  perform set_config('marcelfix.confirma_cero',case when cero then 'si' else 'no' end,true);
  perform set_config('marcelfix.confirma_tasa',case when alta then 'si' else 'no' end,true);
  if regla_id is null then
    insert into private.reglas_ganancias(tipo_reparacion_id,marca_id,modelo_id,metodo_calculo,
      base_porcentaje,monto_base,porcentaje,ganancia_minima,ganancia_maxima)
    values(tipo,marca,modelo,r.metodo_calculo,r.base_porcentaje,r.monto_base,r.porcentaje,r.ganancia_minima,r.ganancia_maxima)
    returning * into r;
  else
    if (previo.tipo_reparacion_id,previo.marca_id,previo.modelo_id) is distinct from (tipo,marca,modelo)
      then raise exception 'MF_DESTINO_INMUTABLE'; end if;
    update private.reglas_ganancias set metodo_calculo=r.metodo_calculo, base_porcentaje=r.base_porcentaje,
      monto_base=r.monto_base,porcentaje=r.porcentaje,ganancia_minima=r.ganancia_minima,ganancia_maxima=r.ganancia_maxima
    where id=regla_id returning * into r;
    if not found then return to_jsonb(previo); end if;
  end if;
  return to_jsonb(r);
end;
$$;
revoke all on function private.administrar_ganancias_v1 from public,anon,service_role;
grant execute on function private.administrar_ganancias_v1 to authenticated;

create function public.consultar_configuracion_ganancias_v1(p_datos jsonb)
returns jsonb language sql security invoker set search_path = '' as $$
  select private.administrar_ganancias_v1('config',p_datos);
$$;
revoke all on function public.consultar_configuracion_ganancias_v1 from public,anon,service_role;
grant execute on function public.consultar_configuracion_ganancias_v1 to authenticated;

create function public.consultar_reglas_ganancias_v1(p_datos jsonb)
returns jsonb language sql security invoker set search_path = '' as $$
  select private.administrar_ganancias_v1('reglas',p_datos);
$$;
revoke all on function public.consultar_reglas_ganancias_v1 from public,anon,service_role;
grant execute on function public.consultar_reglas_ganancias_v1 to authenticated;

create function public.simular_ganancia_v1(p_datos jsonb)
returns jsonb language sql security invoker set search_path = '' as $$
  select private.administrar_ganancias_v1('simular',p_datos);
$$;
revoke all on function public.simular_ganancia_v1 from public,anon,service_role;
grant execute on function public.simular_ganancia_v1 to authenticated;

create function public.guardar_regla_ganancia_v1(p_datos jsonb)
returns jsonb language sql security invoker set search_path = '' as $$
  select private.administrar_ganancias_v1('guardar',p_datos);
$$;
revoke all on function public.guardar_regla_ganancia_v1 from public,anon,service_role;
grant execute on function public.guardar_regla_ganancia_v1 to authenticated;

create function public.cambiar_estado_regla_ganancia_v1(p_datos jsonb)
returns jsonb language sql security invoker set search_path = '' as $$
  select private.administrar_ganancias_v1('estado',p_datos);
$$;
revoke all on function public.cambiar_estado_regla_ganancia_v1 from public,anon,service_role;
grant execute on function public.cambiar_estado_regla_ganancia_v1 to authenticated;

create function public.activar_motor_ganancias_v1(p_datos jsonb)
returns jsonb language sql security invoker set search_path = '' as $$
  select private.administrar_ganancias_v1('activar',p_datos);
$$;
revoke all on function public.activar_motor_ganancias_v1 from public,anon,service_role;
grant execute on function public.activar_motor_ganancias_v1 to authenticated;

create function public.consultar_historial_ganancias_v1(p_datos jsonb)
returns jsonb language sql security invoker set search_path = '' as $$
  select private.administrar_ganancias_v1('historial',p_datos);
$$;
revoke all on function public.consultar_historial_ganancias_v1 from public,anon,service_role;
grant execute on function public.consultar_historial_ganancias_v1 to authenticated;
commit;
