-- Ejecutar con psql -X -v ON_ERROR_STOP=1 en una copia local recién migrada.
-- Los identificadores son sintéticos. No ejecuta limpieza ni confirma la transacción.
begin;
set local plpgsql.check_asserts = on;
do $$
declare x record; resultado jsonb; regla jsonb;
begin
  assert (select count(*) from information_schema.columns where table_schema='private' and table_name in
    ('configuracion_ganancias','reglas_ganancias','cotizaciones_comerciales','auditorias_ganancias'))=36;
  assert (select count(*) from information_schema.columns where table_schema='public' and table_name='cotizaciones'
    and column_name in ('monto_honorarios_adicionales','monto_refacciones_adicionales'))=2;
  assert (select count(*) from private.configuracion_ganancias where id=1 and activado_en is null)=1;
  assert not exists(select 1 from private.reglas_ganancias);
  for x in select * from (values
    ('A01',700,300,'formula','honorarios',150,15,200,1500,200,1200),
    ('A02',1100,405,'formula','honorarios',150,15,200,1500,210.75,1716),
    ('A03',800.25,200,'fijo',null,0,null,null,null,0,1001),
    ('A04',700.10,300,'fijo',null,300,null,null,null,300,1301),
    ('A05',700.60,300,'fijo',null,300,null,null,null,300,1301),
    ('A06',700,300,'porcentaje','costo_total',null,20,null,null,200,1200),
    ('A07',1000,500,'porcentaje','costo_total',null,20,null,null,300,1800),
    ('A08',1000.01,500,'porcentaje','costo_total',null,20,null,null,300.002,1801),
    ('A09',999.99,0.01,'porcentaje','honorarios',null,0.0001,null,null,0.00000001,1001),
    ('A10',10000,1000,'formula','costo_total',150,15,200,1500,1500,12500),
    ('A11',700,100,'porcentaje','honorarios',null,200,null,null,200,1000),
    ('Solo base',100,0,'formula',null,15,null,null,null,15,115),
    ('Solo piso',100,0,'formula','honorarios',null,10,50,null,50,150),
    ('Solo tope',0,100,'formula','costo_total',null,50,null,10,10,110),
    ('Sin honorarios',900,0,'porcentaje','honorarios',null,10,null,null,0,900)
  ) v(caso,r,h,m,b,f,p,lo,hi,g,venta) loop
    regla:=jsonb_build_object('metodo_calculo',x.m,'base_porcentaje',x.b,'monto_base',x.f,
      'porcentaje',x.p,'ganancia_minima',x.lo,'ganancia_maxima',x.hi);
    resultado:=private.calcular_precio_comercial_v1(regla,x.r,x.h);
    assert (resultado->>'precio')::numeric=x.venta and (resultado->>'ganancia')::numeric=x.g,x.caso;
    assert (resultado->>'ganancia_efectiva')::numeric=x.venta-x.r-x.h,x.caso;
  end loop;
  for regla in select value from jsonb_array_elements('[
    {},{"metodo_calculo":"formula"},{"metodo_calculo":"fijo"},
    {"metodo_calculo":"porcentaje","porcentaje":2},
    {"metodo_calculo":"porcentaje","base_porcentaje":"honorarios"},
    {"metodo_calculo":"fijo","monto_base":-1},{"metodo_calculo":"fijo","monto_base":0.001},
    {"metodo_calculo":"fijo","monto_base":1,"porcentaje":0},
    {"metodo_calculo":"formula","monto_base":1,"ganancia_minima":10,"ganancia_maxima":5},
    {"metodo_calculo":"formula","monto_base":0,"ganancia_minima":10},
    {"metodo_calculo":"formula","porcentaje":0.00001,"base_porcentaje":"honorarios"}
  ]') loop
    begin
      perform private.validar_regla_ganancia_v1(regla); raise exception 'Se aceptó %',regla;
    exception when raise_exception then assert sqlerrm='MF_REGLA_INVALIDA',sqlerrm; end;
  end loop;
  for x in select * from (values (0,0),(-1,5),(0.001,1),('NaN'::numeric,10),(null,10),(9999999999,0)) v(r,h) loop
    begin
      perform private.calcular_precio_comercial_v1('{"metodo_calculo":"fijo","monto_base":1}',x.r,x.h);
      raise exception 'Costo inválido aceptado';
    exception when raise_exception then assert sqlerrm in ('MF_COSTOS_INVALIDOS','MF_PRECIO_FUERA_DE_RANGO'); end;
  end loop;
  raise notice 'OK • 38 campos, A01–A11, 4 variantes y 17 entradas inválidas';
end;
$$;

do $$
declare rol text; tabla text;
begin
  foreach rol in array array['anon','authenticated','service_role'] loop
    foreach tabla in array array['configuracion_ganancias','reglas_ganancias','cotizaciones_comerciales','auditorias_ganancias'] loop
      assert not has_table_privilege(rol,'private.'||tabla,'SELECT,INSERT,UPDATE,DELETE,TRUNCATE'),rol||tabla;
      assert (select relrowsecurity from pg_class where oid=('private.'||tabla)::regclass);
    end loop;
    assert not has_function_privilege(rol,'private.calcular_precio_comercial_v1(jsonb,numeric,numeric)','execute');
  end loop;
  assert not has_function_privilege('anon','public.guardar_regla_ganancia_v1(jsonb)','execute');
  foreach rol in array array['anon','authenticated'] loop
    assert not has_table_privilege(rol,'public.folios_entregas_sucursal_v1','SELECT');
    assert not has_table_privilege(rol,'public.folios_pendientes_envio_taller_v1','SELECT');
    assert not has_function_privilege(rol,'public.consultar_ventas_v1(uuid[])','execute');
    assert not has_function_privilege(rol,'public.emitir_precios_comerciales_v1(uuid,jsonb,boolean)','execute');
    assert not has_function_privilege(rol,'private.precios_reparacion_v1(uuid)','execute');
  end loop;
end;
$$;
set local role authenticated;
do $$
declare v text; operacion text;
begin
  foreach v in array array['{}','{"app_metadata":{"role":"admin"},"aal":"aal1"}',
    '{"app_metadata":{"role":"taller"},"aal":"aal2"}','{"user_metadata":{"role":"admin"},"aal":"aal2"}'] loop
    perform set_config('request.jwt.claims',(v::jsonb||jsonb_build_object('sub',gen_random_uuid()))::text,true);
    foreach operacion in array array['config','reglas','historial','simular','guardar','estado','activar'] loop
      begin perform private.administrar_ganancias_v1(operacion,'{}'); raise exception 'MFA omitido';
      exception when insufficient_privilege then assert sqlerrm='MF_ADMIN_MFA'; end;
    end loop;
    begin perform public.detalle_ganancia_v1(gen_random_uuid()); raise exception 'Detalle sin MFA';
    exception when insufficient_privilege then assert sqlerrm='MF_ADMIN_MFA'; end;
  end loop;
  begin perform * from private.reglas_ganancias; raise exception 'Acceso directo';
  exception when insufficient_privilege then null; end;
  raise notice 'OK • RLS, permisos, rol y segundo factor';
end;
$$;
reset role;
rollback;
