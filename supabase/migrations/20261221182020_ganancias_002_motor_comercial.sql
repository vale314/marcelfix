-- MarcelFix · 002. Las cantidades entran en pesos. El porcentaje se guarda en puntos.
begin;
set local search_path = '';
set local lock_timeout = '5s';

-- Validar antes de convertir a numeric(p,s), que de otro modo redondearía.
create function private.validar_regla_ganancia_v1(p jsonb)
returns jsonb language plpgsql immutable set search_path = '' as $$
declare
  k text;
  metodo private.metodo_calculo_ganancia;
  base private.base_porcentaje_ganancia;
  monto numeric;
  tasa numeric;
  piso numeric;
  tope numeric;
begin
  if jsonb_typeof(p) is distinct from 'object' then raise exception 'MF_REGLA_INVALIDA'; end if;
  foreach k in array array['monto_base','porcentaje','ganancia_minima','ganancia_maxima'] loop
    if jsonb_typeof(p->k) not in ('null','number') then raise exception 'MF_IMPORTE_INVALIDO'; end if;
  end loop;
  metodo := (p->>'metodo_calculo')::private.metodo_calculo_ganancia;
  base := (p->>'base_porcentaje')::private.base_porcentaje_ganancia;
  monto := (p->>'monto_base')::numeric;
  tasa := (p->>'porcentaje')::numeric;
  piso := (p->>'ganancia_minima')::numeric;
  tope := (p->>'ganancia_maxima')::numeric;
  if not private.parametros_ganancia_validos_v1(metodo,base,monto,tasa,piso,tope) then
    raise exception 'MF_REGLA_INVALIDA';
  end if;
  return jsonb_build_object('metodo_calculo',metodo, 'base_porcentaje',base,
    'monto_base',monto,'porcentaje',tasa,'ganancia_minima',piso,'ganancia_maxima',tope);
exception when invalid_text_representation then raise exception 'MF_REGLA_INVALIDA';
end;
$$;

create function private.calcular_precio_comercial_v1(
  p_regla jsonb, p_refacciones numeric, p_honorarios numeric
) returns jsonb language plpgsql immutable set search_path = '' as $$
declare
  r jsonb := private.validar_regla_ganancia_v1(p_regla);
  costo numeric := p_refacciones + p_honorarios;
  base numeric;
  inicial numeric;
  g numeric;
  precio numeric;
begin
  if p_regla ? 'version_calculo' and p_regla->'version_calculo' is distinct from '1'::jsonb then
    raise exception 'MF_VERSION_CALCULO';
  end if;
  if costo is null or costo <= 0 or costo > 9999999999
     or p_refacciones < 0 or p_honorarios < 0
     or round(p_refacciones,2) <> p_refacciones or round(p_honorarios,2) <> p_honorarios then
    raise exception 'MF_COSTOS_INVALIDOS';
  end if;
  base := case r->>'base_porcentaje'
      when 'honorarios' then p_honorarios when 'costo_total' then costo else 0 end;
  inicial := coalesce((r->>'monto_base')::numeric,0)
    + base * coalesce((r->>'porcentaje')::numeric,0) * 0.01;
  -- PostgreSQL omite NULL en greatest/least. El valor calculado nunca es NULL.
  g := least(greatest(inicial,(r->>'ganancia_minima')::numeric),(r->>'ganancia_maxima')::numeric);
  precio := ceil(costo + g);
  if precio > 9999999999 then raise exception 'MF_PRECIO_FUERA_DE_RANGO'; end if;
  return jsonb_build_object(
    'costo',costo, 'base',base, 'sin_limites',inicial, 'ganancia',g, 'ajuste',precio-costo-g,
    'precio',precio, 'ganancia_efectiva',precio-costo,
    'limite',case when g > inicial then 'minimo' when g < inicial then 'maximo' else null end
  );
end;
$$;

create function private.resolver_regla_ganancia_v1(p_tipo uuid,p_modelo uuid)
returns jsonb language plpgsql stable set search_path = '' as $$
declare
  marca uuid;
  r private.reglas_ganancias;
begin
  if not exists(select 1 from private.configuracion_ganancias where id=1 and activado_en is not null)
    then raise exception 'MF_MOTOR_INACTIVO'; end if;
  select marca_id into marca from public.modelos_catalogo where id=p_modelo;
  if marca is null or not exists(select 1 from public.tipos_reparacion where id=p_tipo)
    then raise exception 'MF_CATALOGO_INVALIDO'; end if;

  select * into r from private.reglas_ganancias
  where activo and (tipo_reparacion_id is null or tipo_reparacion_id=p_tipo)
    and (marca_id is null or marca_id=marca) and (modelo_id is null or modelo_id=p_modelo)
  order by (modelo_id is not null) desc, (marca_id is not null) desc, (tipo_reparacion_id is not null) desc
  limit 1;
  if not found then raise exception 'MF_REGLA_AUSENTE'; end if;
  return private.validar_regla_ganancia_v1(to_jsonb(r)) || jsonb_build_object(
    'regla_ganancia_id',r.id,'tipo_reparacion_id',p_tipo,'modelo_id',p_modelo,'marca_id',marca,
    'version_calculo',1,'congelado_en',statement_timestamp(),
    'alcance_aplicado',case when r.modelo_id is not null then 'modelo'
      when r.marca_id is not null then 'marca' when r.tipo_reparacion_id is not null
      then 'subcategoria' else 'general' end);
end;
$$;

-- En IA se registra la regla sin importes. Al llegar la cotización se toma
-- exclusivamente esa copia. Las cantidades técnicas se vuelven a leer bajo bloqueo.
create function private.registrar_cotizacion_comercial_v1(p_reparacion uuid,p_regla jsonb default null)
returns numeric language plpgsql set search_path = '' as $$
declare
  c private.cotizaciones_comerciales;
  t public.cotizaciones;
  tipo uuid;
  modelo uuid;
  marca uuid;
  calc jsonb;
begin
  select r.tipo_reparacion_id,f.modelo_catalogo_id,m.marca_id into tipo,modelo,marca
  from public.reparaciones r join public.folios f on f.id=r.folio_id
  join public.modelos_catalogo m on m.id=f.modelo_catalogo_id
  where r.id=p_reparacion for update of r;
  if not found then raise exception 'MF_CATALOGO_INVALIDO'; end if;
  select * into c from private.cotizaciones_comerciales where reparacion_id=p_reparacion for update;
  if not found then
    if p_regla is null or (p_regla->>'tipo_reparacion_id')::uuid is distinct from tipo
      or (p_regla->>'modelo_id')::uuid is distinct from modelo
      or (p_regla->>'marca_id')::uuid is distinct from marca
      or p_regla->'version_calculo' is distinct from '1'::jsonb
      or not exists (select 1 from private.configuracion_ganancias where id=1
        and activado_en <= (p_regla->>'congelado_en')::timestamptz
        and (p_regla->>'congelado_en')::timestamptz <= clock_timestamp())
      then raise exception 'MF_PRESUPUESTO_INVALIDO'; end if;
    perform private.validar_regla_ganancia_v1(p_regla);
    select * into c from jsonb_populate_record(null::private.cotizaciones_comerciales,
      p_regla - array['ganancia_inicial','precio_comercial_inicial','ganancia_recotizada','precio_comercial_recotizado']);
    if not exists (select 1 from private.reglas_ganancias g where g.id=c.regla_ganancia_id
      and (g.tipo_reparacion_id is null or g.tipo_reparacion_id=tipo)
      and (g.marca_id is null or g.marca_id=marca) and (g.modelo_id is null or g.modelo_id=modelo)
      and c.alcance_aplicado::text=case when g.modelo_id is not null then 'modelo'
        when g.marca_id is not null then 'marca' when g.tipo_reparacion_id is not null then 'subcategoria'
        else 'general' end) then raise exception 'MF_PRESUPUESTO_INVALIDO'; end if;
    c.reparacion_id := p_reparacion;
    insert into private.cotizaciones_comerciales select c.*;
  elsif p_regla is not null then
    raise exception 'MF_PRESUPUESTO_EXISTENTE';
  end if;
  select * into t from public.cotizaciones where reparacion_id=p_reparacion for update;
  if not found then
    if not exists(select 1 from public.estimaciones_ia where reparacion_id=p_reparacion)
      then raise exception 'MF_COSTOS_AUSENTES'; end if;
    return null;
  end if;
  if c.precio_comercial_inicial is not null then return c.precio_comercial_inicial; end if;
  calc := private.calcular_precio_comercial_v1(to_jsonb(c),t.monto_refacciones,t.monto_honorarios);
  update private.cotizaciones_comerciales set ganancia_inicial=(calc->>'ganancia')::numeric,
    precio_comercial_inicial=(calc->>'precio')::numeric where reparacion_id=p_reparacion;
  return (calc->>'precio')::numeric;
end;
$$;

create function private.recalcular_precio_comercial_v1(p_reparacion uuid,p_refacciones numeric,p_honorarios numeric)
returns numeric language plpgsql set search_path = '' as $$
declare c private.cotizaciones_comerciales; t public.cotizaciones; calc jsonb;
begin
  perform 1 from public.reparaciones where id=p_reparacion for update;
  select * into c from private.cotizaciones_comerciales where reparacion_id=p_reparacion for update;
  select * into t from public.cotizaciones where reparacion_id=p_reparacion for update;
  if t.estado_cotizacion is distinct from 'autorizada' or c.precio_comercial_inicial is null
    or c.precio_comercial_recotizado is not null or t.monto_recotizacion is not null
    then raise exception 'MF_RECOTIZACION_NO_PERMITIDA'; end if;
  if p_refacciones is null or p_honorarios is null or p_refacciones<0 or p_honorarios<0
    or p_refacciones+p_honorarios <= 0 then raise exception 'MF_COSTOS_INVALIDOS'; end if;
  calc:=private.calcular_precio_comercial_v1(to_jsonb(c),
    t.monto_refacciones+p_refacciones,t.monto_honorarios+p_honorarios);
  update private.cotizaciones_comerciales set ganancia_recotizada=(calc->>'ganancia')::numeric,
    precio_comercial_recotizado=(calc->>'precio')::numeric where reparacion_id=p_reparacion;
  return (calc->>'precio')::numeric - c.precio_comercial_inicial;
end;
$$;

create function private.obtener_precio_comercial_vigente_v1(p_reparacion uuid)
returns table(estado text,precio numeric,propuesta numeric) language sql stable set search_path = '' as $$
  select case
      when r.estado in ('rechazada_por_cliente','rechazada_por_tecnico') or
        t.estado_cotizacion='rechazada' or t.estado_recotizacion='rechazada' then 'rechazada'
      when c.precio_comercial_inicial is null then 'pendiente_tecnico'
      when t.estado_cotizacion='pendiente' or t.estado_recotizacion='pendiente' then 'pendiente_cliente'
      else 'autorizada' end,
    case when r.estado in ('rechazada_por_cliente','rechazada_por_tecnico')
        or t.estado_recotizacion='rechazada' or t.estado_cotizacion is distinct from 'autorizada' then null
      when t.estado_recotizacion='autorizada' then c.precio_comercial_recotizado
      else c.precio_comercial_inicial end,
    case when t.estado_recotizacion='pendiente' then c.precio_comercial_recotizado
      when t.estado_cotizacion='pendiente' then c.precio_comercial_inicial end
  from private.cotizaciones_comerciales c join public.reparaciones r on r.id=c.reparacion_id
  left join public.cotizaciones t on t.reparacion_id=c.reparacion_id
  where c.reparacion_id=p_reparacion;
$$;

revoke all on function private.validar_regla_ganancia_v1, private.calcular_precio_comercial_v1,
  private.resolver_regla_ganancia_v1, private.registrar_cotizacion_comercial_v1,
  private.recalcular_precio_comercial_v1, private.obtener_precio_comercial_vigente_v1
  from public, anon, authenticated, service_role;
commit;
