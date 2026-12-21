begin;
set local plpgsql.check_asserts=on;
set local request.jwt.claims='{"sub":"11111111-1111-4111-8111-111111111111","app_metadata":{"role":"admin"},"aal":"aal2"}';
set local role authenticated;
do $$
declare g jsonb; tmp jsonb; t jsonb; registros int;
begin
  tmp:=public.consultar_configuracion_ganancias_v1('{}');
  assert tmp->>'activado_en' is null and jsonb_array_length(tmp->'tipos')=40;
  begin perform public.guardar_regla_ganancia_v1('{"metodo_calculo":"fijo","monto_base":0}');
    raise exception 'Cero sin confirmar'; exception when raise_exception then assert sqlerrm='MF_CONFIRMAR_CERO'; end;
  begin perform public.guardar_regla_ganancia_v1('{"metodo_calculo":"porcentaje","porcentaje":110,"base_porcentaje":"costo_total"}');
    raise exception 'Porcentaje sin confirmar'; exception when raise_exception then assert sqlerrm='MF_CONFIRMAR_TASA'; end;
  g:=public.guardar_regla_ganancia_v1('{"metodo_calculo":"fijo","monto_base":300}');
  begin perform public.guardar_regla_ganancia_v1('{"metodo_calculo":"fijo","monto_base":500}');
    raise exception 'General duplicada'; exception when unique_violation then null; end;
  perform public.guardar_regla_ganancia_v1(g);
  assert (public.consultar_historial_ganancias_v1('{}')->>'total')::int=1;
  perform public.guardar_regla_ganancia_v1(g||'{"monto_base":301}');
  begin perform public.guardar_regla_ganancia_v1(g||'{"monto_base":302}');
    raise exception 'Revisión obsoleta'; exception when raise_exception then assert sqlerrm='MF_REGLA_DESACTUALIZADA'; end;
  assert (public.simular_ganancia_v1('{"regla":{"metodo_calculo":"fijo","monto_base":300},"refacciones":700,"honorarios":300}')->>'precio')::numeric=1300;
  assert (public.consultar_historial_ganancias_v1('{}')->>'total')::int=2;
  registros:=0;
  for t in select value from jsonb_array_elements(tmp->'tipos') loop
    if registros=39 then
      begin perform public.activar_motor_ganancias_v1('{"confirmar":true}');
        raise exception 'Faltaba una regla'; exception when raise_exception then assert sqlerrm='MF_COBERTURA_INCOMPLETA'; end;
    end if;
    perform public.guardar_regla_ganancia_v1(jsonb_build_object('tipo_reparacion_id',t->>'id',
      'metodo_calculo','fijo','monto_base',100));
    registros:=registros+1;
  end loop;
  begin perform public.activar_motor_ganancias_v1('{}'); raise exception 'Se activó sin confirmar';
    exception when raise_exception then assert sqlerrm='MF_CONFIRMAR_ACTIVACION'; end;
  tmp:=public.activar_motor_ganancias_v1('{"confirmar":true}');
  assert tmp=public.activar_motor_ganancias_v1('{"confirmar":true}');
  assert (public.consultar_historial_ganancias_v1('{"accion":"ACTIVAR_MOTOR"}')->>'total')::int=1;
  assert (public.consultar_reglas_ganancias_v1('{}')->>'total')::int=41;
  assert jsonb_array_length(public.consultar_reglas_ganancias_v1('{"pagina":2}')->'filas')=16;
  raise notice 'OK • general única, doble guardado, sesión obsoleta, activación 39/40 y 40/40, paginación';
end;
$$;
reset role;

-- La operación entera debe revertirse si el evento asociado no se puede escribir.
create function pg_temp.fallar_evento() returns trigger language plpgsql as $$
begin raise exception 'MF_PRUEBA_EVENTO'; end;
$$;
create trigger prueba_fallar before insert on private.auditorias_ganancias
for each row execute function pg_temp.fallar_evento();
do $$
declare original jsonb; cantidad bigint;
begin
  original:=public.consultar_configuracion_ganancias_v1('{}')->'general';
  select count(*) into cantidad from private.auditorias_ganancias;
  begin
    perform public.guardar_regla_ganancia_v1(original||'{"monto_base":450}');
    raise exception 'Se permitió un cambio sin historial';
  exception when raise_exception then assert sqlerrm='MF_PRUEBA_EVENTO',sqlerrm; end;
  assert public.consultar_configuracion_ganancias_v1('{}')->'general'=original;
  assert (select count(*) from private.auditorias_ganancias)=cantidad;
  raise notice 'OK • el error del registro de auditoría revierte todo el cambio';
end;
$$;
drop trigger prueba_fallar on private.auditorias_ganancias;

do $$
declare
  suc uuid; emp uuid; tec uuid; marca uuid; otra uuid; modelo uuid; tipo uuid; nuevo uuid;
  fol uuid; rep uuid; r jsonb; m jsonb; oferta jsonb; obsoleta jsonb; diferencia numeric; estado record;
begin
  insert into public.sucursales(nombre,direccion,pin_hash) values('Prueba 004','Local','prueba004') returning id into suc;
  insert into public.empleados(nombre_completo,nip_hash) values('Prueba 004','prueba004') returning id into emp;
  insert into public.tecnicos(nombre_completo,nip_hash) values('Prueba 004','prueba004') returning id into tec;
  insert into public.marcas_catalogo(nombre,creado_por_empleado_id,sucursal_origen_id)
    values('Marca 004',emp,suc) returning id into marca;
  insert into public.marcas_catalogo(nombre,creado_por_empleado_id,sucursal_origen_id)
    values('Otra 004',emp,suc) returning id into otra;
  insert into public.modelos_catalogo(nombre,marca_id,creado_por_empleado_id,sucursal_origen_id)
    values('Modelo 004',marca,emp,suc) returning id into modelo;
  select id into tipo from public.tipos_reparacion order by id limit 1;
  insert into public.tipos_reparacion(nombre,categoria_reparacion_id,orden_visual)
    select 'Tipo 004',categoria_reparacion_id,999 from public.tipos_reparacion limit 1 returning id into nuevo;
  assert private.resolver_regla_ganancia_v1(nuevo,modelo)->>'alcance_aplicado'='general';
  assert private.resolver_regla_ganancia_v1(tipo,modelo)->>'alcance_aplicado'='subcategoria';
  begin insert into private.reglas_ganancias(tipo_reparacion_id,marca_id,modelo_id,metodo_calculo,monto_base)
    values(tipo,otra,modelo,'fijo',1); raise exception 'Modelo de otra marca';
    exception when foreign_key_violation then null; end;
  r:=public.guardar_regla_ganancia_v1(jsonb_build_object('tipo_reparacion_id',tipo,'marca_id',marca,
     'metodo_calculo','formula','monto_base',150,'porcentaje',15,'base_porcentaje','honorarios',
     'ganancia_minima',200,'ganancia_maxima',1500));
  m:=public.guardar_regla_ganancia_v1(jsonb_build_object('tipo_reparacion_id',tipo,'marca_id',marca,
    'modelo_id',modelo,'metodo_calculo','fijo','monto_base',0,'confirmar_cero',true));
  assert private.resolver_regla_ganancia_v1(tipo,modelo)->>'alcance_aplicado'='modelo';
  assert (private.resolver_regla_ganancia_v1(tipo,modelo)->>'monto_base')::numeric=0;
  m:=public.cambiar_estado_regla_ganancia_v1(m||'{"activo":false}');
  begin perform public.guardar_regla_ganancia_v1((m-'id')||'{"confirmar_cero":true}');
    raise exception 'Modelo inactivo duplicado'; exception when unique_violation then null; end;
  oferta:=private.resolver_regla_ganancia_v1(tipo,modelo);
  assert oferta->>'alcance_aplicado'='marca';
  perform public.guardar_regla_ganancia_v1(r||'{"monto_base":999}');
  perform public.cambiar_estado_regla_ganancia_v1(m||'{"activo":true}');
  assert private.resolver_regla_ganancia_v1(tipo,modelo)->>'alcance_aplicado'='modelo';
  insert into public.folios(sucursal_id,cliente_nombre,cliente_telefono,marca,modelo,modelo_catalogo_id,
    descripcion_problema,recibido_por_empleado_id) values(suc,'Prueba','0000000000','Marca 004','Modelo 004',modelo,'Prueba',emp)
    returning id into fol;
  insert into public.reparaciones(folio_id,tipo_reparacion_id,origen,descripcion_problema,estado)
    values(fol,tipo,'recepcion','Prueba','en_reparacion') returning id into rep;
  insert into public.cotizaciones(reparacion_id,cotizada_por_tecnico_id,monto_refacciones,monto_honorarios,estado_cotizacion,respondido_en)
    values(rep,tec,700,300,'autorizada',now());
  assert private.registrar_cotizacion_comercial_v1(rep,oferta)=1200;
  diferencia:=private.recalcular_precio_comercial_v1(rep,400,105);
  assert diferencia=516;
  update public.cotizaciones set monto_refacciones_adicionales=400,monto_honorarios_adicionales=105,
    estado_recotizacion='pendiente',motivo_recotizacion='Prueba',
    recotizado_en=now(),recotizada_por_tecnico_id=tec where reparacion_id=rep;
  select * into estado from private.obtener_precio_comercial_vigente_v1(rep);
  assert estado.precio=1200 and estado.propuesta=1716;
  update public.cotizaciones set estado_recotizacion='autorizada',recotizacion_respondida_en=now() where reparacion_id=rep;
  assert (select precio from private.obtener_precio_comercial_vigente_v1(rep))=1716;
  update public.cotizaciones set estado_recotizacion='rechazada' where reparacion_id=rep;
  assert (select precio is null from private.obtener_precio_comercial_vigente_v1(rep));
  begin update private.cotizaciones_comerciales set precio_comercial_inicial=1300 where reparacion_id=rep;
    raise exception 'Cambió la venta'; exception when raise_exception then assert sqlerrm='MF_PRECIO_HISTORICO'; end;
  begin delete from private.auditorias_ganancias; raise exception 'Se borró el historial';
    exception when raise_exception then assert sqlerrm like '%inmutable%'; end;
  begin update private.configuracion_ganancias set activado_en=null; raise exception 'Se desactivó';
    exception when raise_exception then assert sqlerrm='MF_ACTIVACION_PERMANENTE'; end;
  raise notice 'OK • jerarquía, $0, congelación, adicional $505, venta $1,716, rechazo e historial protegido';
end;
$$;
rollback;
