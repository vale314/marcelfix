-- MarcelFix V1, bloque IA 1: persistencia y cotización técnica antes del traslado.
-- Requiere las migraciones existentes hasta 20261017040000.
-- No cambia columnas, rangos, relaciones ni el alta de recepción con técnico.
-- Las RPC nuevas son exclusivas del servidor (service_role).
-- La interfaz y el proveedor de IA se conectan en los siguientes bloques.

begin;

create or replace function public.crear_recepcion_ia_v1(
  p_folio_id uuid,
  p_sucursal_id uuid,
  p_empleado_id uuid,
  p_cliente jsonb,
  p_equipo jsonb,
  p_reparaciones jsonb,
  p_estado_fisico jsonb,
  p_seguridad jsonb,
  p_fotografias jsonb,
  p_anticipo jsonb,
  p_estimado_en timestamptz
)
returns jsonb
language plpgsql
security invoker
set search_path = ''
set lock_timeout = '5s'
as $$
declare
  v_now timestamptz := statement_timestamp();
  v_estimado_en timestamptz;

  v_folio_text text;
  v_existing_branch_id uuid;
  v_existing_result jsonb;
  v_modelo_catalogo_id uuid;

  v_repair_item jsonb;
  v_repair_id uuid;
  v_repair_type_id uuid;
  v_repair_type_name text;
  v_subfolio text;
  v_problem_description text;
  v_minimum_amount numeric(12, 2);
  v_maximum_amount numeric(12, 2);
  v_confidence public.nivel_confianza_ia;

  v_repair_count integer;
  v_distinct_repair_count integer;
  v_estimate_maximum_total numeric(12, 2) := 0;
  v_result_repairs jsonb := '[]'::jsonb;

  v_has_visible_damage boolean;
  v_damage_description text;

  v_photo_item jsonb;
  v_photo_path text;
  v_photo_order integer;
  v_photo_count integer;

  v_advance_amount numeric(12, 2);
  v_advance_method text;
begin
  -- ---------------------------------------------------------------------------
  -- Validación de identificadores y actores
  -- ---------------------------------------------------------------------------

  if p_folio_id is null then
    raise exception 'El identificador de la recepción es obligatorio.';
  end if;

  -- Un reintento de la misma recepción no genera folios ni pagos duplicados.
  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended(p_folio_id::text, 0)
  );

  perform 1
  from public.sucursales
  where id = p_sucursal_id
    and activo = true
  for share;

  if not found then
    raise exception 'La sucursal no existe o se encuentra inactiva.';
  end if;

  perform 1
  from public.empleados
  where id = p_empleado_id
    and activo = true
  for share;

  if not found then
    raise exception 'El empleado no existe o se encuentra inactivo.';
  end if;

  -- ---------------------------------------------------------------------------
  -- Idempotencia
  --
  -- El requestId de la cotización se utiliza como id del folio. Si el cliente
  -- repite la petición después de una pérdida de conexión, se devuelve la
  -- recepción ya creada y no se generan folios duplicados.
  -- ---------------------------------------------------------------------------

  select sucursal_id
  into v_existing_branch_id
  from public.folios
  where id = p_folio_id;

  if found then
    if v_existing_branch_id <> p_sucursal_id then
      raise exception
        'El identificador de recepción ya pertenece a otra sucursal.';
    end if;

    if not exists (
      select 1 from public.reparaciones r
      join public.estimaciones_ia e on e.reparacion_id = r.id
      where r.folio_id = p_folio_id
    ) or exists (
      select 1 from public.reparaciones r
      left join public.estimaciones_ia e on e.reparacion_id = r.id
      where r.folio_id = p_folio_id and e.id is null
    ) then
      raise exception 'MF_RECEPTION_SOURCE_MISMATCH';
    end if;

    select jsonb_build_object(
      'folioId',
      f.id,
      'folio',
      f.folio,
      'repairs',
      coalesce(
        (
          select jsonb_agg(
            jsonb_build_object(
              'repairId',
              r.id,
              'subfolio',
              r.subfolio,
              'repairTypeName',
              tr.nombre
            )
            order by r.subfolio
          )
          from public.reparaciones as r
          join public.tipos_reparacion as tr
            on tr.id = r.tipo_reparacion_id
          where r.folio_id = f.id
        ),
        '[]'::jsonb
      )
    )
    into v_existing_result
    from public.folios as f
    where f.id = p_folio_id;

    return v_existing_result;
  end if;

  -- ---------------------------------------------------------------------------
  -- Validación del cliente
  -- ---------------------------------------------------------------------------

  if p_cliente is null
    or jsonb_typeof(p_cliente) <> 'object'
  then
    raise exception 'La información del cliente no es válida.';
  end if;

  if nullif(btrim(p_cliente ->> 'full_name'), '') is null then
    raise exception 'El nombre del cliente es obligatorio.';
  end if;

  if nullif(btrim(p_cliente ->> 'phone'), '') is null
    or (p_cliente ->> 'phone') !~ '^[0-9]{10}$'
  then
    raise exception 'El teléfono del cliente debe contener 10 dígitos.';
  end if;

  -- ---------------------------------------------------------------------------
  -- Validación del equipo
  -- ---------------------------------------------------------------------------

  if p_equipo is null
    or jsonb_typeof(p_equipo) <> 'object'
  then
    raise exception 'La información del equipo no es válida.';
  end if;

  if nullif(btrim(p_equipo ->> 'brand'), '') is null then
    raise exception 'La marca del equipo es obligatoria.';
  end if;

  if nullif(btrim(p_equipo ->> 'model'), '') is null then
    raise exception 'El modelo del equipo es obligatorio.';
  end if;

  if nullif(
    btrim(p_equipo ->> 'general_description'),
    ''
  ) is null then
    raise exception 'La descripción general del equipo es obligatoria.';
  end if;

  -- Las solicitudes anteriores al catálogo no traen este identificador.
  -- Los textos cotizados son una captura histórica; no se sustituyen aquí.
  if p_equipo ? 'catalog_model_id'
    and (p_equipo -> 'catalog_model_id') <> 'null'::jsonb
  then
    if jsonb_typeof(p_equipo -> 'catalog_model_id') <> 'string'
      or (p_equipo ->> 'catalog_model_id') !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$'
    then
      raise exception 'MF_CATALOG_INVALID_MODEL';
    end if;
    v_modelo_catalogo_id := (p_equipo ->> 'catalog_model_id')::uuid;
    perform 1 from public.modelos_catalogo
      where id = v_modelo_catalogo_id for key share;
    if not found then
      raise exception 'MF_CATALOG_MODEL_NOT_FOUND';
    end if;
  end if;

  -- ---------------------------------------------------------------------------
  -- Validación de reparaciones
  -- ---------------------------------------------------------------------------

  if p_reparaciones is null
    or jsonb_typeof(p_reparaciones) <> 'array'
  then
    raise exception 'Las reparaciones no son válidas.';
  end if;

  v_repair_count := jsonb_array_length(p_reparaciones);

  if v_repair_count < 1 or v_repair_count > 40 then
    raise exception 'La recepción debe contener entre 1 y 40 reparaciones.';
  end if;

  select count(
    distinct repair_item.value ->> 'repair_type_id'
  )
  into v_distinct_repair_count
  from jsonb_array_elements(p_reparaciones)
    as repair_item(value);

  if v_distinct_repair_count <> v_repair_count then
    raise exception
      'Los tipos de reparación deben ser válidos y no pueden repetirse.';
  end if;

  -- ---------------------------------------------------------------------------
  -- Validación del estado físico
  -- ---------------------------------------------------------------------------

  if p_estado_fisico is null
    or jsonb_typeof(p_estado_fisico) <> 'object'
    or not (p_estado_fisico ? 'has_visible_damage')
    or jsonb_typeof(
      p_estado_fisico -> 'has_visible_damage'
    ) <> 'boolean'
  then
    raise exception 'El estado físico del equipo no es válido.';
  end if;

  v_has_visible_damage :=
    (p_estado_fisico ->> 'has_visible_damage')::boolean;

  v_damage_description := nullif(
    btrim(p_estado_fisico ->> 'description'),
    ''
  );

  if v_has_visible_damage
    and v_damage_description is null
  then
    raise exception 'La descripción del daño visible es obligatoria.';
  end if;

  -- ---------------------------------------------------------------------------
  -- Validación de seguridad
  -- ---------------------------------------------------------------------------

  if p_seguridad is null
    or jsonb_typeof(p_seguridad) <> 'object'
  then
    raise exception 'La información de seguridad no es válida.';
  end if;

  -- ---------------------------------------------------------------------------
  -- Validación de fotografías
  -- ---------------------------------------------------------------------------

  if p_fotografias is null
    or jsonb_typeof(p_fotografias) <> 'array'
  then
    raise exception 'La información de las fotografías no es válida.';
  end if;

  v_photo_count := jsonb_array_length(p_fotografias);

  if v_photo_count > 4 then
    raise exception 'Solo pueden registrarse hasta 4 fotografías.';
  end if;

  -- ---------------------------------------------------------------------------
  -- Fecha de la cotización
  -- ---------------------------------------------------------------------------

  v_estimado_en := least(
    coalesce(p_estimado_en, v_now),
    v_now
  );

  -- ---------------------------------------------------------------------------
  -- Folio
  -- ---------------------------------------------------------------------------

  insert into public.folios (
    id,
    sucursal_id,
    cliente_nombre,
    cliente_telefono,
    marca,
    modelo,
    modelo_catalogo_id,
    capacidad,
    color,
    imei,
    numero_serie,
    numero_modelo,
    fuente_identificacion,
    descripcion_problema,
    estado_global,
    es_urgente,
    recibido_por_empleado_id,
    creado_en,
    actualizado_en
  )
  values (
    p_folio_id,
    p_sucursal_id,
    btrim(p_cliente ->> 'full_name'),
    btrim(p_cliente ->> 'phone'),
    btrim(p_equipo ->> 'brand'),
    btrim(p_equipo ->> 'model'),
    v_modelo_catalogo_id,
    nullif(btrim(p_equipo ->> 'capacity'), ''),
    nullif(btrim(p_equipo ->> 'color'), ''),
    nullif(btrim(p_equipo ->> 'imei'), ''),
    nullif(btrim(p_equipo ->> 'serial_number'), ''),
    nullif(btrim(p_equipo ->> 'model_number'), ''),
    'manual',
    btrim(p_equipo ->> 'general_description'),
    'en_sucursal',
    coalesce(
      (p_equipo ->> 'is_urgent')::boolean,
      false
    ),
    p_empleado_id,
    v_now,
    v_now
  )
  returning folio
  into v_folio_text;

  -- ---------------------------------------------------------------------------
  -- Subfolios pendientes de cotización técnica y rangos aceptados por el cliente
  -- ---------------------------------------------------------------------------

  for v_repair_item in
    select repair_item.value
    from jsonb_array_elements(p_reparaciones)
      as repair_item(value)
  loop
    begin
      v_repair_type_id :=
        (v_repair_item ->> 'repair_type_id')::uuid;

      if jsonb_typeof(v_repair_item -> 'minimum_amount') is distinct from 'number'
        or jsonb_typeof(v_repair_item -> 'maximum_amount') is distinct from 'number'
        or jsonb_typeof(v_repair_item -> 'confidence') is distinct from 'string'
      then
        raise exception 'MF_INVALID_AI_ESTIMATE';
      end if;

      v_minimum_amount := (v_repair_item ->> 'minimum_amount')::numeric;
      v_maximum_amount := (v_repair_item ->> 'maximum_amount')::numeric;
      v_confidence := (v_repair_item ->> 'confidence')::public.nivel_confianza_ia;
    exception
      when invalid_text_representation
        or numeric_value_out_of_range
      then
        raise exception
          'Una reparación contiene valores inválidos.';
    end;

    v_problem_description := nullif(
      btrim(v_repair_item ->> 'problem_description'),
      ''
    );

    if v_problem_description is null then
      raise exception
        'Todas las reparaciones requieren una descripción.';
    end if;

    if v_minimum_amount < 0 or v_maximum_amount <= 0
      or v_maximum_amount < v_minimum_amount
      or v_minimum_amount::numeric <> (v_repair_item ->> 'minimum_amount')::numeric
      or v_maximum_amount::numeric <> (v_repair_item ->> 'maximum_amount')::numeric
    then
      raise exception 'MF_INVALID_AI_ESTIMATE';
    end if;

    select nombre
    into v_repair_type_name
    from public.tipos_reparacion
    where id = v_repair_type_id;

    if not found then
      raise exception
        'Uno de los tipos de reparación ya no existe.';
    end if;

    v_repair_id := gen_random_uuid();

    insert into public.reparaciones (
      id,
      folio_id,
      tipo_reparacion_id,
      origen,
      descripcion_problema,
      estado,
      creado_en,
      actualizado_en
    )
    values (
      v_repair_id,
      p_folio_id,
      v_repair_type_id,
      'recepcion',
      v_problem_description,
      'pendiente_cotizacion',
      v_now,
      v_now
    )
    returning subfolio
    into v_subfolio;

    insert into public.estimaciones_ia (
      reparacion_id, monto_minimo, monto_maximo, nivel_confianza, creado_en
    ) values (
      v_repair_id, v_minimum_amount, v_maximum_amount, v_confidence, v_estimado_en
    );

    v_estimate_maximum_total := v_estimate_maximum_total + v_maximum_amount;

    v_result_repairs :=
      v_result_repairs ||
      jsonb_build_array(
        jsonb_build_object(
          'repairId',
          v_repair_id,
          'subfolio',
          v_subfolio,
          'repairTypeName',
          v_repair_type_name
        )
      );
  end loop;

  -- ---------------------------------------------------------------------------
  -- Estado físico
  -- ---------------------------------------------------------------------------

  insert into public.estados_fisicos_recepcion (
    folio_id,
    danos_seleccionados,
    observaciones,
    creado_en
  )
  values (
    p_folio_id,
    case
      when v_has_visible_damage
        then array['Daño visible']::text[]
      else '{}'::text[]
    end,
    v_damage_description,
    v_now
  );

  -- ---------------------------------------------------------------------------
  -- Seguridad cifrada previamente por Next.js
  -- ---------------------------------------------------------------------------

  insert into public.seguridad_folios (
    folio_id,
    pin_dispositivo_cifrado,
    contrasena_dispositivo_cifrada,
    patron_desbloqueo_cifrado,
    usa_biometria,
    notas_acceso_cifradas,
    google_correo_cifrado,
    google_contrasena_cifrada,
    apple_id_cifrado,
    apple_contrasena_cifrada,
    creado_en,
    actualizado_en
  )
  values (
    p_folio_id,
    nullif(p_seguridad ->> 'device_pin', ''),
    nullif(p_seguridad ->> 'device_password', ''),
    nullif(p_seguridad ->> 'unlock_pattern', ''),
    coalesce(
      (p_seguridad ->> 'uses_biometrics')::boolean,
      false
    ),
    nullif(p_seguridad ->> 'access_notes', ''),
    nullif(p_seguridad ->> 'google_email', ''),
    nullif(p_seguridad ->> 'google_password', ''),
    nullif(p_seguridad ->> 'apple_id', ''),
    nullif(p_seguridad ->> 'apple_password', ''),
    v_now,
    v_now
  );

  -- ---------------------------------------------------------------------------
  -- Fotografías ya cargadas en Storage
  -- ---------------------------------------------------------------------------

  for v_photo_item in
    select photo_item.value
    from jsonb_array_elements(p_fotografias)
      as photo_item(value)
  loop
    begin
      v_photo_order :=
        (v_photo_item ->> 'order')::integer;
    exception
      when invalid_text_representation
        or numeric_value_out_of_range
      then
        raise exception
          'El orden de una fotografía no es válido.';
    end;

    v_photo_path := nullif(
      btrim(v_photo_item ->> 'storage_path'),
      ''
    );

    if v_photo_path is null then
      raise exception
        'La ruta de una fotografía es obligatoria.';
    end if;

    if v_photo_order < 1 or v_photo_order > 4 then
      raise exception
        'El orden de las fotografías debe estar entre 1 y 4.';
    end if;

    insert into public.fotografias (
      folio_id,
      reparacion_id,
      ruta_storage,
      orden,
      creado_en
    )
    values (
      p_folio_id,
      null,
      v_photo_path,
      v_photo_order,
      v_now
    );
  end loop;

  -- ---------------------------------------------------------------------------
  -- Anticipo obligatorio: al menos el 50% de la suma de máximos de IA
  -- ---------------------------------------------------------------------------

  if p_anticipo is null or p_anticipo = 'null'::jsonb then
    raise exception 'El anticipo es obligatorio para registrar la recepción.';
  end if;

  if p_anticipo is not null then
    if jsonb_typeof(p_anticipo) <> 'object' then
      raise exception 'La información del anticipo no es válida.';
    end if;

    if jsonb_typeof(p_anticipo -> 'amount') is distinct from 'number' then
      raise exception 'El monto del anticipo no es válido.';
    end if;

    begin
      v_advance_amount :=
        round(
          (p_anticipo ->> 'amount')::numeric,
          2
        );
    exception
      when invalid_text_representation
        or numeric_value_out_of_range
      then
        raise exception 'El monto del anticipo no es válido.';
    end;

    v_advance_method :=
      p_anticipo ->> 'payment_method';

    if v_advance_amount <= 0
      or v_advance_amount::numeric <> (p_anticipo ->> 'amount')::numeric
      or v_advance_amount * 2 < v_estimate_maximum_total
    then
      raise exception using message = 'El anticipo debe cubrir al menos el 50% del máximo estimado por IA.';
    end if;

    if v_advance_amount > v_estimate_maximum_total then
      raise exception
        'El anticipo no puede superar el total de la cotización.';
    end if;

    if v_advance_method is null or v_advance_method not in (
      'efectivo',
      'tarjeta',
      'transferencia'
    ) then
      raise exception 'El método de pago no es válido.';
    end if;

    insert into public.pagos (
      folio_id,
      registrado_por_empleado_id,
      tipo_pago,
      monto,
      metodo_pago,
      creado_en
    )
    values (
      p_folio_id,
      p_empleado_id,
      'anticipo',
      v_advance_amount,
      v_advance_method::public.metodo_pago,
      v_now
    );

    insert into public.auditorias_empleados (
      empleado_id,
      sucursal_id,
      accion,
      folio_id,
      reparacion_id,
      detalle,
      creado_en
    )
    values (
      p_empleado_id,
      p_sucursal_id,
      'Registró anticipo',
      p_folio_id,
      null,
      format(
        'Registró un anticipo de $%s para el folio %s.',
        v_advance_amount,
        v_folio_text
      ),
      v_now
    );
  end if;

  -- ---------------------------------------------------------------------------
  -- Auditoría principal de recepción
  -- ---------------------------------------------------------------------------

  insert into public.auditorias_empleados (
    empleado_id,
    sucursal_id,
    accion,
    folio_id,
    reparacion_id,
    detalle,
    creado_en
  )
  values (
    p_empleado_id,
    p_sucursal_id,
    'Registró recepción',
    p_folio_id,
    null,
    format(
      'Registró la recepción del folio %s con %s reparación(es) y rangos de IA aceptados por el cliente; pendiente de cotización técnica.',
      v_folio_text,
      v_repair_count
    ),
    v_now
  );

  return jsonb_build_object(
    'folioId',
    p_folio_id,
    'folio',
    v_folio_text,
    'repairs',
    v_result_repairs
  );
end;
$$;

revoke all on function public.crear_recepcion_ia_v1(
  uuid,
  uuid,
  uuid,
  jsonb,
  jsonb,
  jsonb,
  jsonb,
  jsonb,
  jsonb,
  jsonb,
  timestamptz
) from public, anon, authenticated;

grant execute on function public.crear_recepcion_ia_v1(
  uuid,
  uuid,
  uuid,
  jsonb,
  jsonb,
  jsonb,
  jsonb,
  jsonb,
  jsonb,
  jsonb,
  timestamptz
) to service_role;

comment on function public.crear_recepcion_ia_v1(
  uuid,
  uuid,
  uuid,
  jsonb,
  jsonb,
  jsonb,
  jsonb,
  jsonb,
  jsonb,
  jsonb,
  timestamptz
) is
  'Registra una recepción con estimaciones de IA aceptadas, anticipo y subfolios pendientes de cotización técnica. Solo servidor.';

-- La bandeja se reconstruye desde recepciones guardadas. Sus filas no dependen
-- de canales en vivo, de un navegador abierto ni del plazo inicial de 5 minutos.
create or replace view private.folios_pendientes_cotizacion_ia_v1
with (security_invoker = true)
as
select f.*
from public.folios f
where f.estado_global = 'en_sucursal'
  and f.entregado_en is null
  and not exists (select 1 from public.traslados t where t.folio_id = f.id)
  and exists (select 1 from public.reparaciones r where r.folio_id = f.id)
  and not exists (
    select 1 from public.reparaciones r
    left join public.estimaciones_ia e on e.reparacion_id = r.id
    left join public.cotizaciones c on c.reparacion_id = r.id
    where r.folio_id = f.id and (
      r.origen <> 'recepcion' or r.estado <> 'pendiente_cotizacion'
      or e.id is null or c.id is not null
    )
  );

revoke all on private.folios_pendientes_cotizacion_ia_v1 from public, anon, authenticated;
grant select on private.folios_pendientes_cotizacion_ia_v1 to service_role;

create or replace function public.consultar_pendientes_cotizacion_ia_v1(
  p_folio_id uuid default null,
  p_desde integer default 0,
  p_limite integer default 20
) returns jsonb
language plpgsql security invoker
set search_path = ''
as $$
declare
  v_resultado jsonb;
begin
  if p_desde is null or p_limite is null or p_desde < 0
    or p_desde > 1000000 or p_limite < 1 or p_limite > 100 then
    raise exception 'MF_INVALID_REQUEST';
  end if;

  -- Una sola sentencia da total y filas de la misma instantánea de lectura.
  with pendientes as materialized (
    select f.id, f.creado_en
    from private.folios_pendientes_cotizacion_ia_v1 f
    where p_folio_id is null or f.id = p_folio_id
  ), pagina as (
    select f.* from private.folios_pendientes_cotizacion_ia_v1 f
    join pendientes p on p.id = f.id
    order by f.creado_en, f.id
    limit p_limite offset p_desde
  )
  select jsonb_build_object(
    'total', (select count(*) from pendientes),
    'requests', coalesce(jsonb_agg(jsonb_build_object(
      'folioId', f.id,
      'folio', f.folio,
      'branchId', f.sucursal_id,
      'branchName', s.nombre,
      'createdAt', f.creado_en,
      'revision', f.actualizado_en,
      'equipment', jsonb_build_object(
        'brand', f.marca, 'model', f.modelo,
        'modelNumber', coalesce(f.numero_modelo, ''),
        'capacity', coalesce(f.capacidad, ''), 'color', coalesce(f.color, ''),
        'imei', coalesce(f.imei, ''), 'serialNumber', coalesce(f.numero_serie, ''),
        'generalDescription', f.descripcion_problema
      ),
      'repairs', (
        select jsonb_agg(jsonb_build_object(
          'repairId', r.id, 'subfolio', r.subfolio,
          'repairTypeId', r.tipo_reparacion_id,
          'categoryName', cr.nombre, 'repairTypeName', tr.nombre,
          'problemDescription', r.descripcion_problema,
          'minimumAmount', e.monto_minimo, 'maximumAmount', e.monto_maximo,
          'confidence', e.nivel_confianza
        ) order by r.subfolio)
        from public.reparaciones r
        join public.estimaciones_ia e on e.reparacion_id = r.id
        join public.tipos_reparacion tr on tr.id = r.tipo_reparacion_id
        join public.categorias_reparacion cr on cr.id = tr.categoria_reparacion_id
        where r.folio_id = f.id
      )
    ) order by f.creado_en, f.id), '[]'::jsonb)
  ) into v_resultado
  from pagina f join public.sucursales s on s.id = f.sucursal_id;

  return v_resultado;
end;
$$;

revoke all on function public.consultar_pendientes_cotizacion_ia_v1(uuid, integer, integer)
  from public, anon, authenticated;
grant execute on function public.consultar_pendientes_cotizacion_ia_v1(uuid, integer, integer)
  to service_role;

create or replace function public.cotizar_recepcion_ia_v1(
  p_folio_id uuid,
  p_revision timestamptz,
  p_reparaciones jsonb,
  p_nip_hash text
) returns jsonb
language plpgsql security invoker
set search_path = '' set lock_timeout = '5s'
as $$
declare
  v_folio public.folios%rowtype;
  v_tecnico public.tecnicos%rowtype;
  v_reparacion public.reparaciones%rowtype;
  v_estimacion public.estimaciones_ia%rowtype;
  v_sucursal_id uuid;
  v_item jsonb;
  v_reparacion_id uuid;
  v_refacciones numeric;
  v_honorarios numeric;
  v_cantidad integer;
  v_en_rango boolean;
  v_pendientes integer := 0;
  v_now timestamptz;
  v_estado_global public.estado_global_folio;
  v_resultados jsonb := '[]'::jsonb;
begin
  if p_folio_id is null or p_revision is null
    or p_nip_hash is null or p_nip_hash !~ '^[0-9a-f]{64}$'
    or p_reparaciones is null or jsonb_typeof(p_reparaciones) <> 'array' then
    raise exception 'MF_INVALID_REQUEST';
  end if;
  v_cantidad := jsonb_array_length(p_reparaciones);
  if v_cantidad < 1 or v_cantidad > 40 then raise exception 'MF_INVALID_REQUEST'; end if;

  -- Validar antes de escribir: todos los identificadores e importes en centavos.
  for v_item in select value from jsonb_array_elements(p_reparaciones) loop
    if jsonb_typeof(v_item) <> 'object'
      or jsonb_typeof(v_item -> 'repairId') is distinct from 'string'
      or jsonb_typeof(v_item -> 'partsCents') is distinct from 'number'
      or jsonb_typeof(v_item -> 'laborCents') is distinct from 'number' then
      raise exception 'MF_INVALID_REQUEST';
    end if;
    v_reparacion_id := (v_item ->> 'repairId')::uuid;
    v_refacciones := (v_item ->> 'partsCents')::numeric;
    v_honorarios := (v_item ->> 'laborCents')::numeric;
    if v_refacciones < 0 or v_honorarios < 0
      or v_refacciones <> trunc(v_refacciones) or v_honorarios <> trunc(v_honorarios)
      or v_refacciones > 999999999999 or v_honorarios > 999999999999
      or v_refacciones + v_honorarios <= 0 or v_refacciones + v_honorarios > 999999999999 then
      raise exception 'MF_INVALID_REQUEST';
    end if;
  end loop;
  if (select count(distinct (x ->> 'repairId')::uuid)
    from jsonb_array_elements(p_reparaciones) x) <> v_cantidad then
    raise exception 'MF_INVALID_REQUEST';
  end if;

  select sucursal_id into v_sucursal_id from public.folios where id = p_folio_id;
  if not found then raise exception 'MF_RECORD_NOT_FOUND'; end if;
  perform s.id from public.sucursales s where s.id = v_sucursal_id for share;
  select t.* into v_tecnico from public.tecnicos t
    where t.nip_hash = p_nip_hash and t.activo for share;
  if not found then raise exception 'MF_TECHNICIAN_INVALID'; end if;

  -- Mismo orden de bloqueos que traslados y respuestas del cliente.
  select f.* into v_folio from public.folios f where f.id = p_folio_id for update;
  if not found then raise exception 'MF_RECORD_NOT_FOUND'; end if;
  perform r.id from public.reparaciones r where r.folio_id = p_folio_id order by r.id for update;
  perform e.id from public.estimaciones_ia e join public.reparaciones r on r.id = e.reparacion_id
    where r.folio_id = p_folio_id order by e.id for share of e;
  perform c.id from public.cotizaciones c join public.reparaciones r on r.id = c.reparacion_id
    where r.folio_id = p_folio_id order by c.id for update of c;
  perform t.id from public.traslados t where t.folio_id = p_folio_id order by t.id for share;

  if (select count(*) from public.reparaciones r where r.folio_id = p_folio_id) <> v_cantidad
    or exists (
      select 1 from jsonb_array_elements(p_reparaciones) x
      left join public.reparaciones r on r.id = (x ->> 'repairId')::uuid and r.folio_id = p_folio_id
      left join public.estimaciones_ia e on e.reparacion_id = r.id
      where r.id is null or e.id is null or r.origen <> 'recepcion'
    ) then raise exception 'MF_INVALID_REQUEST'; end if;

  -- Recuperación de una confirmación perdida: exactamente el mismo técnico y
  -- los mismos importes devuelven lo guardado, sin repetir escrituras ni auditorías.
  if not exists (
    select 1 from jsonb_array_elements(p_reparaciones) x
    left join public.cotizaciones c on c.reparacion_id = (x ->> 'repairId')::uuid
    where c.id is null or c.cotizada_por_tecnico_id <> v_tecnico.id
      or c.monto_refacciones * 100 <> (x ->> 'partsCents')::numeric
      or c.monto_honorarios * 100 <> (x ->> 'laborCents')::numeric
  ) then
    select coalesce(jsonb_agg(jsonb_build_object(
      'repairId', r.id, 'state', r.estado,
      'withinRange', c.monto_refacciones + c.monto_honorarios between e.monto_minimo and e.monto_maximo
    ) order by r.subfolio), '[]'::jsonb) into v_resultados
    from public.reparaciones r
    join public.cotizaciones c on c.reparacion_id = r.id
    join public.estimaciones_ia e on e.reparacion_id = r.id
    where r.folio_id = p_folio_id;
    return jsonb_build_object('folioId', p_folio_id, 'globalState', v_folio.estado_global,
      'updatedAt', v_folio.actualizado_en, 'technicianName', v_tecnico.nombre_completo,
      'alreadyQuoted', true, 'repairs', v_resultados);
  end if;

  if v_folio.actualizado_en is distinct from p_revision then raise exception 'MF_STALE_RECEPTION'; end if;
  if not exists (select 1 from private.folios_pendientes_cotizacion_ia_v1 f where f.id = p_folio_id) then
    raise exception 'MF_AI_RECEPTION_NOT_AVAILABLE';
  end if;

  v_now := clock_timestamp();
  for v_reparacion in select r.* from public.reparaciones r where r.folio_id = p_folio_id order by r.subfolio loop
    select x into v_item from jsonb_array_elements(p_reparaciones) x
      where (x ->> 'repairId')::uuid = v_reparacion.id;
    select e.* into strict v_estimacion from public.estimaciones_ia e where e.reparacion_id = v_reparacion.id;
    v_refacciones := (v_item ->> 'partsCents')::numeric / 100;
    v_honorarios := (v_item ->> 'laborCents')::numeric / 100;
    v_en_rango := v_refacciones + v_honorarios between v_estimacion.monto_minimo and v_estimacion.monto_maximo;

    insert into public.cotizaciones (
      reparacion_id, cotizada_por_tecnico_id, monto_refacciones, monto_honorarios,
      estado_cotizacion, creado_en, respondido_en
    ) values (
      v_reparacion.id, v_tecnico.id, v_refacciones, v_honorarios,
      case when v_en_rango then 'autorizada' else 'pendiente' end::public.estado_respuesta_cotizacion,
      v_now, case when v_en_rango then v_now else null end
    );
    update public.reparaciones set estado = case when v_en_rango then 'autorizada'
      else 'esperando_cliente' end::public.estado_reparacion where id = v_reparacion.id;
    if not v_en_rango then v_pendientes := v_pendientes + 1; end if;
    insert into public.auditorias_tecnicos (
      tecnico_id, sucursal_id, accion, folio_id, reparacion_id, detalle, creado_en
    ) values (
      v_tecnico.id, v_sucursal_id, 'COTIZO_REPARACION', p_folio_id, v_reparacion.id,
      format('Cotizó %s. Refacciones: %s MXN. Honorarios: %s MXN. Rango de IA aceptado: %s–%s MXN. %s',
        v_reparacion.subfolio, v_refacciones, v_honorarios, v_estimacion.monto_minimo, v_estimacion.monto_maximo,
        case when v_en_rango then 'Autorizada por estar dentro del rango aceptado.'
          else 'Fuera del rango; requiere respuesta del cliente.' end), v_now
    );
    v_resultados := v_resultados || jsonb_build_array(jsonb_build_object(
      'repairId', v_reparacion.id, 'withinRange', v_en_rango,
      'state', case when v_en_rango then 'autorizada' else 'esperando_cliente' end
    ));
  end loop;

  v_estado_global := case when v_pendientes > 0 then 'esperando_cliente'
    else 'en_sucursal' end::public.estado_global_folio;
  update public.folios set estado_global = v_estado_global where id = p_folio_id
    returning actualizado_en into v_now;
  return jsonb_build_object('folioId', p_folio_id, 'globalState', v_estado_global,
    'updatedAt', v_now, 'technicianName', v_tecnico.nombre_completo,
    'alreadyQuoted', false, 'repairs', v_resultados);
end;
$$;

revoke all on function public.cotizar_recepcion_ia_v1(uuid, timestamptz, jsonb, text)
  from public, anon, authenticated;
grant execute on function public.cotizar_recepcion_ia_v1(uuid, timestamptz, jsonb, text) to service_role;


-- Se mantiene la exigencia de cotización técnica y respuesta de cada subfolio.
-- El ajuste del anticipo solo distingue su base: máximo de IA o precio técnico.
create or replace view public.folios_pendientes_envio_taller_v1
with (security_invoker = true)
as
-- Conservar las columnas y su orden: esta vista es anterior al catálogo.
select f.id, f.folio, f.sucursal_id, f.cliente_nombre, f.cliente_telefono,
  f.marca, f.modelo, f.capacidad, f.color, f.imei, f.numero_serie, f.numero_modelo,
  f.fuente_identificacion, f.producto_externo_id, f.descripcion_problema,
  f.estado_global, f.recibido_por_empleado_id, f.entregado_por_empleado_id,
  f.observaciones_entrega, f.entregado_en, f.creado_en, f.actualizado_en, f.es_urgente
from public.folios as f
where
  -- El equipo todavía permanece en la sucursal.
  f.estado_global = 'en_sucursal'
  and f.entregado_en is null

  -- V1 permite un único recorrido por folio y dirección.
  and not exists (
    select 1
    from public.traslados as t
    where t.folio_id = f.id
  )

  -- Un equipo con todas sus reparaciones rechazadas no viaja.
  and exists (
    select 1
    from public.reparaciones as r
    where r.folio_id = f.id
      and r.estado = 'autorizada'
  )

  -- Todos los subfolios deben estar cotizados técnicamente,
  -- respondidos y con estados coherentes.
  and not exists (
    select 1
    from public.reparaciones as r
    left join public.cotizaciones as c
      on c.reparacion_id = r.id
    where r.folio_id = f.id
      and (
        c.id is null
        or c.cotizada_por_tecnico_id is null

        or c.estado_cotizacion not in (
          'autorizada',
          'rechazada'
        )

        -- Los adicionales pertenecen al proceso dentro del taller.
        or c.monto_recotizacion is not null

        or r.estado not in (
          'autorizada',
          'rechazada_por_cliente',
          'rechazada_por_tecnico'
        )

        or (
          r.estado = 'autorizada'
          and c.estado_cotizacion <> 'autorizada'
        )

        or (
          r.estado in (
            'rechazada_por_cliente',
            'rechazada_por_tecnico'
          )
          and c.estado_cotizacion <> 'rechazada'
        )

        or (
          r.estado = 'autorizada'
          and (
            c.monto_refacciones + c.monto_honorarios
          ) <= 0
        )
      )
  )

  -- Recepción normal: mitad del importe técnico autorizado.
  -- Recepción de IA: mitad del máximo que aceptó el cliente al recibir.
  -- Se mantiene un anticipo; el saldo definitivo se liquida en la entrega.
  -- Solo se suman las reparaciones autorizadas y se conserva precisión numeric.
  and exists (
    select 1
    from public.pagos as p
    where p.folio_id = f.id
      and p.tipo_pago = 'anticipo'
      and p.monto > 0
      and p.monto * 2 >= (
        select coalesce(
          sum(
            case when e.id is not null then e.monto_maximo
              else c.monto_refacciones + c.monto_honorarios end
          ),
          0
        )
        from public.reparaciones as r
        join public.cotizaciones as c
          on c.reparacion_id = r.id
        left join public.estimaciones_ia as e
          on e.reparacion_id = r.id
        where r.folio_id = f.id
          and r.estado = 'autorizada'
          and c.estado_cotizacion = 'autorizada'
      )
  );


-- Si se rechazan todos los subfolios antes del envío, el equipo ya está en la
-- sucursal. La entrega existente registra su devolución y muestra saldo a favor
-- con las mismas reglas de cobro; no se crea ningún traslado ni reembolso falso.
create or replace view public.folios_entregas_sucursal_v1
with (security_invoker = true) as
select f.id, f.folio, f.sucursal_id, f.cliente_nombre, f.cliente_telefono,
  f.marca, f.modelo, f.capacidad, f.color, f.imei, f.numero_serie, f.numero_modelo,
  f.fuente_identificacion, f.producto_externo_id, f.descripcion_problema,
  f.estado_global, f.recibido_por_empleado_id, f.entregado_por_empleado_id,
  f.observaciones_entrega, f.entregado_en, f.creado_en, f.actualizado_en, f.es_urgente,
  coalesce(regreso.recibido_en, f.actualizado_en) as listo_desde, cobro.*
from public.folios f
left join public.traslados regreso on regreso.folio_id = f.id
  and regreso.sucursal_id = f.sucursal_id and regreso.direccion = 'taller_a_sucursal'
  and regreso.recibido_en is not null
cross join lateral private.resumen_cobro_entrega_v1(f.id) cobro
where ((f.estado_global = 'listo_para_entregar' and f.entregado_en is null)
    or (f.estado_global = 'entregado' and f.entregado_en is not null
      and f.entregado_por_empleado_id is not null))
  and exists (select 1 from public.reparaciones r where r.folio_id = f.id)
  and not exists (select 1 from public.reparaciones r where r.folio_id = f.id
    and r.estado not in ('finalizada', 'rechazada_por_cliente', 'rechazada_por_tecnico'))
  and (
    (regreso.recibido_en is not null and exists (
      select 1 from public.traslados ida where ida.folio_id = f.id
        and ida.sucursal_id = f.sucursal_id and ida.direccion = 'sucursal_a_taller'
        and ida.recibido_en is not null
    ))
    or (
      not exists (select 1 from public.traslados t where t.folio_id = f.id)
      and not exists (
        select 1 from public.reparaciones r
        left join public.estimaciones_ia e on e.reparacion_id = r.id
        left join public.cotizaciones c on c.reparacion_id = r.id
        where r.folio_id = f.id and (
          r.origen <> 'recepcion' or e.id is null or c.id is null
          or c.estado_cotizacion <> 'rechazada'
          or r.estado not in ('rechazada_por_cliente', 'rechazada_por_tecnico')
        )
      )
    )
  );

comment on view public.folios_entregas_sucursal_v1 is
  'Equipos recibidos de regreso o recepciones de IA rechazadas en sucursal sin traslados. Cobro y entrega existentes. Solo servidor.';

notify pgrst, 'reload schema';

commit;
