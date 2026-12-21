-- Ejecutar únicamente sobre una base local desechable mf_prueba_* sin folios.
-- Este recorrido confirma transacciones para reproducir el reloj de cada petición.
\set ON_ERROR_STOP on
do $$ begin
  if current_database() !~ '^mf_prueba_' or exists(select 1 from public.folios)
    then raise exception 'Se requiere una base nueva de pruebas mf_prueba_*'; end if;
end; $$;
begin;
set local plpgsql.check_asserts=on;
set local request.jwt.claims='{"sub":"11111111-1111-4111-8111-111111111111","app_metadata":{"role":"admin"},"aal":"aal2"}';
insert into private.reglas_ganancias(metodo_calculo,monto_base) values('fijo',300);
insert into private.reglas_ganancias(tipo_reparacion_id,metodo_calculo,monto_base,porcentaje,base_porcentaje,ganancia_minima,ganancia_maxima)
  select id,'formula',150,15,'honorarios',200,1500 from public.tipos_reparacion;
select public.activar_motor_ganancias_v1('{"confirmar":true}');

commit;
set role service_role;
set plpgsql.check_asserts=on;
do $$
declare
  suc uuid; emp uuid; tec uuid; marca uuid; modelo uuid; tipo uuid; segundo uuid; tercero uuid;
  fol uuid:=gen_random_uuid(); rep uuid; tid uuid; snap jsonb; item jsonb; venta jsonb;
  cliente jsonb:='{"full_name":"Prueba local","phone":"0000000000"}';
  equipo jsonb; fisico jsonb:='{"has_visible_damage":false}'; pago jsonb:='{"amount":600,"payment_method":"efectivo"}';
  nip text:=repeat('1',64); nt text:=repeat('2',64); cot public.cotizaciones;
  res jsonb; info jsonb; rev jsonb; stamp timestamptz; inicio jsonb; monto numeric; limite numeric;
  bateria uuid; respuesta jsonb;
begin
  assert public.motor_ganancias_activo_v1();
  insert into public.sucursales(nombre,direccion,pin_hash) values('Caja 003','Local','prueba003') returning id into suc;
  insert into public.empleados(nombre_completo,nip_hash) values('Sucursal 003',nip) returning id into emp;
  insert into public.tecnicos(nombre_completo,nip_hash) values('Taller 003',nt) returning id into tec;
  insert into public.marcas_catalogo(nombre,creado_por_empleado_id,sucursal_origen_id)
    values('Marca 003',emp,suc) returning id into marca;
  insert into public.modelos_catalogo(nombre,marca_id,creado_por_empleado_id,sucursal_origen_id)
    values('Modelo 003',marca,emp,suc) returning id into modelo;
  equipo:=jsonb_build_object('brand','Marca 003','model','Modelo 003','catalog_model_id',modelo,'general_description','Prueba');
  select id into tipo from public.tipos_reparacion order by id limit 1;
  select id into segundo from public.tipos_reparacion where id<>tipo order by id limit 1;
  snap:=public.emitir_precios_comerciales_v1(modelo,jsonb_build_array(jsonb_build_object(
    'repairTypeId',tipo,'partsAmount',700,'laborAmount',300)),false)->tipo::text;
  assert (snap->>'price')::numeric=1200;
  item:=jsonb_build_array(snap||jsonb_build_object('repair_type_id',tipo,'problem_description','Prueba',
    'parts_amount',700,'labor_amount',300));
  foreach monto in array array[599.99,1200.01] loop
    begin
      perform public.crear_recepcion_v1(fol,suc,emp,tec,cliente,equipo,item,fisico,'{}','[]',
        pago||jsonb_build_object('amount',monto),now());
      raise exception 'Anticipo fuera de límites';
    exception when raise_exception then assert sqlerrm like '%anticipo%' or sqlerrm='MF_ANTICIPO_INSUFICIENTE',sqlerrm; end;
    assert not exists(select 1 from public.folios where id=fol);
  end loop;
  begin
    perform public.crear_recepcion_v1(fol,suc,emp,tec,cliente,equipo,jsonb_set(item,'{0,price}','1000'),fisico,'{}','[]',pago,now());
    raise exception 'Precio modificado';
  exception when raise_exception then assert sqlerrm='MF_PRECIO_INCONSISTENTE',sqlerrm; end;
  inicio:=public.crear_recepcion_v1(fol,suc,emp,tec,cliente,equipo,item,fisico,'{}','[]',pago,now());
  assert inicio=public.crear_recepcion_v1(fol,suc,emp,tec,cliente,equipo,item,fisico,'{}','[]',pago,now());
  assert not public.coincide_recepcion_v1(fol,suc,modelo,item,pago||'{"amount":601}',false);
  assert (select count(*) from public.pagos where folio_id=fol)=1;
  select id into strict rep from public.reparaciones where folio_id=fol;
  assert exists(select 1 from public.folios_pendientes_envio_taller_v1 where id=fol);
  commit;
  perform public.confirmar_envio_taller_v1(suc,array[fol],nip);
  select id into strict tid from public.traslados where folio_id=fol;
  commit;
  perform public.recibir_equipo_taller_v1(fol,tid,nt);
  commit;
  select actualizado_en into stamp from public.reparaciones where id=rep;
  perform public.actualizar_reparacion_taller_v1(fol,rep,stamp,'iniciar','{}',nt);
  commit;
  select actualizado_en into stamp from public.reparaciones where id=rep;
  res:=public.actualizar_reparacion_taller_v1(fol,rep,stamp,'recotizar',
    '{"extraPartsCents":40000,"extraLaborCents":10500,"reason":"Prueba","sameScope":true}',nt);
  assert res->>'repairState'='esperando_cliente';
  venta:=public.consultar_ventas_v1(array[rep])->rep::text;
  assert (venta->>'inicial')::numeric=1200 and (venta->>'adicional')::numeric=516 and (venta->>'final')::numeric=1200;
  select * into strict cot from public.cotizaciones where reparacion_id=rep;
  assert cot.monto_recotizacion=505;
  rev:=jsonb_build_object('priceCents',120000,'quotedAt',cot.creado_en,'extraCents',51600,
    'extraReason',cot.motivo_recotizacion,'extraQuotedAt',cot.recotizado_en);
  begin
    perform public.registrar_respuesta_cotizacion_v1(suc,fol,rep,cot.id,nip,'requote','autorizada',
      rev||'{"extraCents":50500}','Registró autorización');
    raise exception 'Se aceptó una revisión incorrecta';
  exception when raise_exception then assert sqlerrm='MF_STALE_QUOTATION',sqlerrm; end;
  commit;
  perform public.registrar_respuesta_cotizacion_v1(suc,fol,rep,cot.id,nip,'requote','autorizada',rev,'Registró autorización');
  commit;
  select actualizado_en into stamp from public.reparaciones where id=rep;
  perform public.actualizar_reparacion_taller_v1(fol,rep,stamp,'finalizar','{}',nt);
  commit;
  perform public.confirmar_regreso_sucursal_v1(array[fol],nt);
  select id into strict tid from public.traslados where folio_id=fol and direccion='taller_a_sucursal';
  commit;
  perform public.recibir_equipo_sucursal_v1(suc,fol,tid,nip);
  select to_jsonb(f) into strict info from public.folios_entregas_sucursal_v1 f where id=fol;
  assert (info->>'total_centavos')::bigint=171600 and (info->>'saldo_centavos')::bigint=111600;
  rev:=jsonb_build_object('totalCents',171600,'paidCents',60000,'balanceCents',111600,'updatedAt',info->>'actualizado_en');
  begin perform public.entregar_equipo_cliente_v1(suc,fol,nip,rev,null,true); raise exception 'Entrega con deuda';
  exception when raise_exception then assert sqlerrm='SALDO_PENDIENTE',sqlerrm; end;
  commit;
  perform public.registrar_liquidacion_folio_v1(suc,fol,nip,rev,'efectivo');
  commit;
  select actualizado_en into stamp from public.folios where id=fol;
  rev:=rev||jsonb_build_object('updatedAt',stamp,'paidCents',171600,'balanceCents',0);
  perform public.entregar_equipo_cliente_v1(suc,fol,nip,rev,null,true);
  assert (select count(*) from public.pagos where folio_id=fol)=2;
  assert (select estado_global='entregado' from public.folios where id=fol);
  raise notice 'OK • recepción, anticipo, repetición, traslados, decisión, cobro $1,116 y entrega';

  -- En las cuatro iteraciones el técnico cotiza $1,000 y la venta real es $1,200.
  for limite in select unnest(array[1200,1500,1199,1600]) loop
    fol:=gen_random_uuid();
    snap:=public.emitir_precios_comerciales_v1(modelo,jsonb_build_array(jsonb_build_object('repairTypeId',tipo)),true)->tipo::text;
    item:=jsonb_build_array(snap||jsonb_build_object('repair_type_id',tipo,'problem_description','IA',
      'minimum_amount',case when limite=1600 then 1201 when limite=1500 then 1200 else 900 end,
      'maximum_amount',limite,'confidence','alta'));
    pago:=jsonb_build_object('amount',limite/2,'payment_method','efectivo');
    perform public.crear_recepcion_ia_v1(fol,suc,emp,cliente,equipo,item,fisico,'{}','[]',pago,now());
    assert not exists(select 1 from public.folios_pendientes_envio_taller_v1 where id=fol);
    commit;
    select actualizado_en into stamp from public.folios where id=fol;
    select id into strict rep from public.reparaciones where folio_id=fol;
    res:=public.consultar_pendientes_cotizacion_ia_v1(fol,0,10);
    assert res::text not like '%minimumAmount%' and res::text not like '%maximumAmount%';
    respuesta:=jsonb_build_array(jsonb_build_object('repairId',rep,'partsCents',70000,'laborCents',30000));
    res:=public.cotizar_recepcion_ia_v1(fol,stamp,respuesta,nt);
    assert (res->'repairs'->0->>'withinRange')::boolean=(limite in (1200,1500));
    res:=public.cotizar_recepcion_ia_v1(fol,stamp,respuesta,nt);
    assert (res->>'alreadyQuoted')::boolean and (res->'repairs'->0->>'withinRange')::boolean=(limite in (1200,1500));
    assert exists(select 1 from public.folios_pendientes_envio_taller_v1 where id=fol)=(limite in (1200,1500));
    if limite in (1199,1600) then
      commit;
      select * into strict cot from public.cotizaciones where reparacion_id=rep;
      rev:=jsonb_build_object('priceCents',120000,'quotedAt',cot.creado_en,'extraCents',null,'extraReason',null,'extraQuotedAt',null);
      perform public.registrar_respuesta_cotizacion_v1(suc,fol,rep,cot.id,nip,'quotation','rechazada',rev,'Registró rechazo');
      assert (select favor_centavos=limite*50 and total_centavos=0 from public.folios_entregas_sucursal_v1 where id=fol);
    end if;
  end loop;
  raise notice 'OK • IA en ambos límites y fuera de ellos, bloqueo, reintento, rechazo y abono a favor';
  -- F10 a F12. Un rechazo nunca elimina la batería del mismo equipo.
  for n in 1..3 loop
    fol:=gen_random_uuid();
    monto:=case when n=1 then 700 else 700.10 end;
    snap:=public.emitir_precios_comerciales_v1(modelo,jsonb_build_array(
      jsonb_build_object('repairTypeId',tipo,'partsAmount',monto,'laborAmount',300),
      jsonb_build_object('repairTypeId',segundo,'partsAmount',100,'laborAmount',100)),false);
    item:=jsonb_build_array(
      (snap->tipo::text)||jsonb_build_object('repair_type_id',tipo,'problem_description','Display','parts_amount',monto,'labor_amount',300),
      (snap->segundo::text)||jsonb_build_object('repair_type_id',segundo,'problem_description','Batería','parts_amount',100,'labor_amount',100));
    pago:=jsonb_build_object('amount',case when n=1 then 800 else 800.50 end,'payment_method','efectivo');
    perform public.crear_recepcion_v1(fol,suc,emp,tec,cliente,equipo,item,fisico,'{}','[]',pago,now());
    assert (select count(*) from public.reparaciones where folio_id=fol)=2;
    select id into strict rep from public.reparaciones where folio_id=fol and tipo_reparacion_id=tipo;
    select id into strict bateria from public.reparaciones where folio_id=fol and tipo_reparacion_id=segundo;
    commit;
    perform public.confirmar_envio_taller_v1(suc,array[fol],nip);
    select id into strict tid from public.traslados where folio_id=fol;
    commit;
    perform public.recibir_equipo_taller_v1(fol,tid,nt);
    commit;
    select actualizado_en into stamp from public.reparaciones where id=rep;
    perform public.actualizar_reparacion_taller_v1(fol,rep,stamp,'iniciar','{}',nt);
    commit;
    select actualizado_en into stamp from public.reparaciones where id=rep;
    res:=public.actualizar_reparacion_taller_v1(fol,rep,stamp,'recotizar',jsonb_build_object(
      'extraPartsCents',case when n=1 then 40000 else 50 end,
      'extraLaborCents',case when n=1 then 10500 else 0 end,'reason','Prueba','sameScope',n<>3),nt);
    assert res->>'repairState'=(case when n=2 then 'en_reparacion' else 'esperando_cliente' end),res::text;
    venta:=public.consultar_ventas_v1(array[rep])->rep::text;
    assert (venta->>'adicional')::numeric=(case when n=1 then 516 else 0 end);
    select * into strict cot from public.cotizaciones where reparacion_id=rep;
    commit;
    if n=2 then
      assert cot.estado_recotizacion='autorizada' and (venta->>'final')::numeric=1201;
      select actualizado_en into stamp from public.reparaciones where id=rep;
      begin
        perform public.actualizar_reparacion_taller_v1(fol,rep,stamp,'recotizar',
          '{"extraPartsCents":10,"extraLaborCents":0,"reason":"Segunda","sameScope":true}',nt);
        raise exception 'Aceptó dos adicionales';
      exception when raise_exception then assert sqlerrm='MF_REQUOTE_ALREADY_EXISTS',sqlerrm; end;
      perform public.actualizar_reparacion_taller_v1(fol,rep,stamp,'finalizar','{}',nt);
    else
      assert cot.estado_recotizacion='pendiente';
      rev:=jsonb_build_object('priceCents',(venta->>'inicial')::numeric*100,'quotedAt',cot.creado_en,
        'extraCents',(venta->>'adicional')::numeric*100,'extraReason',cot.motivo_recotizacion,'extraQuotedAt',cot.recotizado_en);
      perform public.registrar_respuesta_cotizacion_v1(suc,fol,rep,cot.id,nip,'requote','rechazada',rev,'Registró rechazo');
      assert (select estado='rechazada_por_cliente' from public.reparaciones where id=rep);
    end if;
    commit;
    select actualizado_en into stamp from public.reparaciones where id=bateria;
    perform public.actualizar_reparacion_taller_v1(fol,bateria,stamp,'iniciar','{}',nt);
    commit;
    select actualizado_en into stamp from public.reparaciones where id=bateria;
    perform public.actualizar_reparacion_taller_v1(fol,bateria,stamp,'finalizar','{}',nt);
    commit;
    perform public.confirmar_regreso_sucursal_v1(array[fol],nt);
    select id into strict tid from public.traslados where folio_id=fol and direccion='taller_a_sucursal';
    commit;
    perform public.recibir_equipo_sucursal_v1(suc,fol,tid,nip);
    select to_jsonb(f) into strict info from public.folios_entregas_sucursal_v1 f where id=fol;
    if n=2 then
      assert (info->>'total_centavos')::bigint=160100,info::text;
    else
      assert (info->>'total_centavos')::bigint=40000 and
        (info->>'favor_centavos')::bigint=(case when n=1 then 40000 else 40050 end),info::text;
    end if;
    commit;
  end loop;
  raise notice 'OK • dos subfolios, rechazo completo, $400 a favor, cambio de alcance, venta igual y segundo adicional bloqueado';
  -- F07 y F09. Rangos públicos de tres subfolios y una decisión pendiente.
  select id into tercero from public.tipos_reparacion where id not in (tipo,segundo) order by id limit 1;
  fol:=gen_random_uuid();
  snap:=public.emitir_precios_comerciales_v1(modelo,jsonb_build_array(
    jsonb_build_object('repairTypeId',tipo),jsonb_build_object('repairTypeId',segundo),
    jsonb_build_object('repairTypeId',tercero)),true);
  item:=jsonb_build_array(
    (snap->tipo::text)||jsonb_build_object('repair_type_id',tipo,'problem_description','Display',
      'minimum_amount',1000,'maximum_amount',1500,'confidence','media'),
    (snap->segundo::text)||jsonb_build_object('repair_type_id',segundo,'problem_description','Batería',
      'minimum_amount',500,'maximum_amount',800,'confidence','media'),
    (snap->tercero::text)||jsonb_build_object('repair_type_id',tercero,'problem_description','Centro de carga',
      'minimum_amount',300,'maximum_amount',500,'confidence','media'));
  pago:='{"amount":1400,"payment_method":"efectivo"}';
  begin
    perform public.crear_recepcion_ia_v1(fol,suc,emp,cliente,equipo,item,fisico,'{}','[]',pago||'{"amount":1399.99}',now());
    raise exception 'Se aceptó menos de la mitad del máximo';
  exception when raise_exception then assert sqlerrm like '%anticipo%',sqlerrm; end;
  assert not exists(select 1 from public.folios where id=fol);
  perform public.crear_recepcion_ia_v1(fol,suc,emp,cliente,equipo,item,fisico,'{}','[]',pago,now());
  commit;
  select actualizado_en into stamp from public.folios where id=fol;
  select jsonb_agg(jsonb_build_object('repairId',r.id,'partsCents',
    case when r.tipo_reparacion_id=tipo then 70000 else 10000 end,
    'laborCents',case when r.tipo_reparacion_id=tipo then 30000 else 10000 end))
    into respuesta from public.reparaciones r where r.folio_id=fol;
  perform public.cotizar_recepcion_ia_v1(fol,stamp,respuesta,nt);
  assert (select count(*)=2 from public.reparaciones where folio_id=fol and estado='autorizada');
  assert not exists (select 1 from public.folios_pendientes_envio_taller_v1 where id=fol);
  select id into strict rep from public.reparaciones where folio_id=fol and estado='esperando_cliente';
  select * into strict cot from public.cotizaciones where reparacion_id=rep;
  rev:=jsonb_build_object('priceCents',40000,'quotedAt',cot.creado_en,'extraCents',null,'extraReason',null,'extraQuotedAt',null);
  commit;
  perform public.registrar_respuesta_cotizacion_v1(suc,fol,rep,cot.id,nip,'quotation','rechazada',rev,'Registró rechazo');
  assert exists(select 1 from public.folios_pendientes_envio_taller_v1 where id=fol);
  commit;
  perform public.confirmar_envio_taller_v1(suc,array[fol],nip);
  assert (select count(*)=1 from public.traslados where folio_id=fol);
  raise notice 'OK • IA con tres máximos, anticipo de $1,400, traslado bloqueado hasta resolver el subfolio pendiente';
end;
$$;
reset role;
