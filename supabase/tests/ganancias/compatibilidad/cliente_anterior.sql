-- Solo tras antes.sql, 001 a 009 y despues.sql, en otra base local desechable.
-- Valida el formato de la aplicación anterior y el cierre del acceso al activar.
\set ON_ERROR_STOP on
set plpgsql.check_asserts=on;
do $$
begin
  if current_database() !~ '^mf_prueba_legado' or exists(select 1 from private.reglas_ganancias)
    or (select count(*) from public.folios)<>4 then raise exception 'Se requiere la muestra anterior'; end if;
  assert private.admite_version_previa_v1();
  assert not exists(select from pg_proc p where pronamespace='private'::regnamespace
    and proname like 'previa_%' and (has_function_privilege('service_role',oid,'EXECUTE')
    or has_function_privilege('anon',oid,'EXECUTE') or has_function_privilege('authenticated',oid,'EXECUTE')));
end; $$;
set role service_role;
do $$
declare
  f uuid:=gen_random_uuid(); rep uuid; tid uuid; suc uuid; tec uuid; emp uuid; modelo uuid; tipo uuid;
  cliente jsonb:='{"full_name":"Prueba local","phone":"0000000000"}';
  equipo jsonb; fisico jsonb:='{"has_visible_damage":false}';
  pago jsonb:='{"amount":600,"payment_method":"efectivo"}';
  nip text:=repeat('3',64); nt text:=repeat('4',64); cot public.cotizaciones;
  rev jsonb; stamp timestamptz; datos jsonb; res jsonb;
begin
  insert into public.empleados(nombre_completo,nip_hash) values('Empleado prueba',nip) returning id into emp;
  insert into public.tecnicos(nombre_completo,nip_hash) values('Técnico prueba',nt) returning id into tec;
  select id into strict suc from public.sucursales;
  select id into strict modelo from public.modelos_catalogo;
  select id into tipo from public.tipos_reparacion order by id limit 1;
  equipo:=jsonb_build_object('brand','Marca legado','model','Modelo legado','catalog_model_id',modelo,'general_description','Prueba');
  datos:=jsonb_build_array(jsonb_build_object('repair_type_id',tipo,'problem_description','Anterior',
    'parts_amount',700,'labor_amount',300));
  perform public.crear_recepcion_v1(f,suc,emp,tec,cliente,equipo,datos,fisico,'{}','[]',pago,now());
  select id into strict rep from public.reparaciones where folio_id=f;
  assert exists(select 1 from public.folios_pendientes_envio_taller_v1 where id=f);
  commit;
  perform public.confirmar_envio_taller_v1(suc,array[f],nip);
  select id into strict tid from public.traslados where folio_id=f;
  commit;
  perform public.recibir_equipo_taller_v1(f,tid,nt);
  commit;
  select actualizado_en into stamp from public.reparaciones where id=rep;
  perform public.actualizar_reparacion_taller_v1(f,rep,stamp,'iniciar','{}',nt);
  commit;
  select actualizado_en into stamp from public.reparaciones where id=rep;
  res:=public.actualizar_reparacion_taller_v1(f,rep,stamp,'recotizar','{"extraCents":50500,"reason":"Prueba"}',nt);
  assert res->>'repairState'='esperando_cliente';
  select * into strict cot from public.cotizaciones where reparacion_id=rep;
  assert cot.monto_recotizacion=505 and cot.monto_refacciones_adicionales is null;
  rev:=jsonb_build_object('partsCents',70000,'laborCents',30000,'quotedAt',cot.creado_en,'extraCents',50500,
    'extraReason',cot.motivo_recotizacion,'extraQuotedAt',cot.recotizado_en);
  commit;
  perform public.registrar_respuesta_cotizacion_v1(suc,f,rep,cot.id,nip,'requote','autorizada',rev,'Registró autorización');
  assert (public.consultar_ventas_v1(array[rep])->rep::text->>'final')::numeric=1505;
  raise notice 'OK • versión anterior, recepción, traslado, adicional de $505 y autorización';
  commit;
  f:=gen_random_uuid();
  datos:=jsonb_build_array(jsonb_build_object('repair_type_id',tipo,'problem_description','IA anterior',
    'minimum_amount',800,'maximum_amount',1200,'confidence','alta'));
  perform public.crear_recepcion_ia_v1(f,suc,emp,cliente,equipo,datos,fisico,'{}','[]',pago,now());
  commit;
  select id into strict rep from public.reparaciones where folio_id=f;
  select actualizado_en into stamp from public.folios where id=f;
  res:=public.consultar_pendientes_cotizacion_ia_v1(f,0,10);
  assert (res#>>'{requests,0,repairs,0,maximumAmount}')::numeric=1200;
  res:=public.cotizar_recepcion_ia_v1(f,stamp,jsonb_build_array(jsonb_build_object(
    'repairId',rep,'partsCents',70000,'laborCents',30000)),nt);
  assert (res->'repairs'->0->>'withinRange')::boolean;
  assert exists(select 1 from public.folios_pendientes_envio_taller_v1 where id=f);
  raise notice 'OK • versión anterior, IA, solicitud, respuesta y traslado';
end;
$$;
reset role;
begin;
set local request.jwt.claims='{"sub":"11111111-1111-4111-8111-111111111111","app_metadata":{"role":"admin"},"aal":"aal2"}';
insert into private.reglas_ganancias(metodo_calculo,monto_base) values('fijo',300);
insert into private.reglas_ganancias(tipo_reparacion_id,metodo_calculo,monto_base) select id,'fijo',300 from public.tipos_reparacion;
select public.activar_motor_ganancias_v1('{"confirmar":true}');
commit;
do $$
declare
  suc uuid; emp uuid; tec uuid; modelo uuid; tipo uuid; x jsonb; datos jsonb; f uuid:=gen_random_uuid();
  cliente jsonb:='{"full_name":"Prueba local","phone":"0000000000"}';
  equipo jsonb; fisico jsonb:='{"has_visible_damage":false}';
  pago jsonb:='{"amount":650,"payment_method":"efectivo"}';
begin
  assert not private.admite_version_previa_v1();
  select id into strict suc from public.sucursales;
  select id into emp from public.empleados limit 1;
  select id into tec from public.tecnicos limit 1;
  select id into strict modelo from public.modelos_catalogo;
  select id into tipo from public.tipos_reparacion order by id limit 1;
  equipo:=jsonb_build_object('brand','Marca legado','model','Modelo legado','catalog_model_id',modelo,'general_description','Prueba');
  datos:=jsonb_build_array(jsonb_build_object('repair_type_id',tipo,'problem_description','Prueba',
    'parts_amount',700,'labor_amount',300));
  begin
    perform public.crear_recepcion_v1(f,suc,emp,tec,cliente,equipo,datos,fisico,'{}','[]',pago,now());
    raise exception 'Se aceptó el formato anterior';
  exception when raise_exception then assert sqlerrm='MF_PRESUPUESTO_INVALIDO',sqlerrm; end;
  assert not exists(select 1 from public.folios where id=f);
  x:=public.emitir_precios_comerciales_v1(modelo,jsonb_build_array(jsonb_build_object(
    'repairTypeId',tipo,'partsAmount',700,'laborAmount',300)),false)->tipo::text;
  perform public.crear_recepcion_v1(f,suc,emp,tec,cliente,equipo,jsonb_build_array((datos->0)||x),fisico,'{}','[]',pago,now());
  assert (select cc.precio_comercial_inicial=1300 from private.cotizaciones_comerciales cc
    join public.reparaciones r on r.id=cc.reparacion_id where r.folio_id=f);
  raise notice 'OK • tras la activación se rechaza el formato anterior, venta nueva de $1,300';
end;
$$;
