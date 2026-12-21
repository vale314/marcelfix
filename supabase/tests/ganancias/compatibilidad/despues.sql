-- Confirmar la transición después de aplicar 001 a 009 a la muestra de antes.sql.
\set ON_ERROR_STOP on
begin;
set local plpgsql.check_asserts=on;
do $$
declare c record; datos jsonb;
begin
  assert current_database() ~ '^mf_prueba_legado';
  assert (select is_generated='NEVER' from information_schema.columns where table_schema='public'
    and table_name='cotizaciones' and column_name='monto_recotizacion');
  assert (select array_agg(monto_recotizacion order by monto_recotizacion)=array[501,502,503,504]::numeric[]
    from public.cotizaciones where monto_honorarios_adicionales is null and monto_refacciones_adicionales is null);
  assert not exists(select 1 from private.cotizaciones_comerciales);
  for c in select * from public.cotizaciones loop
    datos:=public.consultar_ventas_v1(array[c.reparacion_id])->c.reparacion_id::text;
    assert (datos->>'inicial')::numeric=1000 and (datos->>'adicional')::numeric=c.monto_recotizacion
      and (datos->>'final')::numeric=1000+c.monto_recotizacion, datos::text;
    begin
      update public.cotizaciones set monto_recotizacion=999 where id=c.id;
      raise exception 'Se alteró un adicional histórico';
    exception when raise_exception then assert sqlerrm='MF_RECOTIZACION_INMUTABLE',sqlerrm; end;
  end loop;
  raise notice 'OK • cuatro importes de evaluación íntegros, sin desgloses inventados';
end;
$$;
rollback;
