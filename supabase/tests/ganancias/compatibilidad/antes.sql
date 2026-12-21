-- Fijar una muestra sintética ANTES de aplicar 001. Solo para PostgreSQL local desechable.
\set ON_ERROR_STOP on
do $$
declare suc uuid; emp uuid; tec uuid; marca uuid; modelo uuid; tipo uuid; fol uuid; rep uuid;
begin
  if current_database() !~ '^mf_prueba_legado' or exists(select 1 from public.folios)
     or to_regclass('private.reglas_ganancias') is not null then
     raise exception 'Se requiere una copia desechable mf_prueba_legado de las 16 migraciones originales, sin operaciones';
  end if;
  insert into public.sucursales(nombre,direccion,pin_hash) values('Legado','Local','legado') returning id into suc;
  insert into public.empleados(nombre_completo,nip_hash) values('Legado','legado') returning id into emp;
  insert into public.tecnicos(nombre_completo,nip_hash) values('Legado','legado') returning id into tec;
  insert into public.marcas_catalogo(nombre,creado_por_empleado_id,sucursal_origen_id)
    values('Marca legado',emp,suc) returning id into marca;
  insert into public.modelos_catalogo(nombre,marca_id,creado_por_empleado_id,sucursal_origen_id)
    values('Modelo legado',marca,emp,suc) returning id into modelo;
  select id into tipo from public.tipos_reparacion order by id limit 1;
  for i in 1..4 loop
    insert into public.folios(sucursal_id,cliente_nombre,cliente_telefono,marca,modelo,modelo_catalogo_id,
      descripcion_problema,recibido_por_empleado_id) values(suc,'Prueba','0000000000','Marca legado','Modelo legado',modelo,'Legado',emp)
      returning id into fol;
    insert into public.reparaciones(folio_id,tipo_reparacion_id,origen,descripcion_problema,estado)
      values(fol,tipo,'recepcion','Legado','en_reparacion') returning id into rep;
    insert into public.cotizaciones(reparacion_id,cotizada_por_tecnico_id,monto_refacciones,monto_honorarios,
      estado_cotizacion,respondido_en,monto_recotizacion,motivo_recotizacion,estado_recotizacion,
      recotizado_en,recotizada_por_tecnico_id,recotizacion_respondida_en)
      values(rep,tec,700,300,'autorizada',now(),500+i,'Histórico','autorizada',now(),tec,now());
  end loop;
end;
$$;
