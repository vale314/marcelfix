-- MarcelFix V1: vincular el modelo del catálogo con la recepción.
-- Requiere 20261017010000_equipment_catalog.sql.
-- Conserva firma, fotografías, seguridad, pagos y auditorías de crear_recepcion_v1.

create or replace function public.crear_recepcion_v1(
  p_folio_id uuid,
  p_sucursal_id uuid,
  p_empleado_id uuid,
  p_tecnico_id uuid,
  p_cliente jsonb,
  p_equipo jsonb,
  p_reparaciones jsonb,
  p_estado_fisico jsonb,
  p_seguridad jsonb,
  p_fotografias jsonb,
  p_anticipo jsonb,
  p_cotizado_en timestamptz
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_now timestamptz := statement_timestamp();
  v_cotizado_en timestamptz;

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
  v_parts_amount numeric(12, 2);
  v_labor_amount numeric(12, 2);

  v_repair_count integer;
  v_distinct_repair_count integer;
  v_quotation_total numeric(12, 2) := 0;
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

  perform 1
  from public.sucursales
  where id = p_sucursal_id
    and activo = true;

  if not found then
    raise exception 'La sucursal no existe o se encuentra inactiva.';
  end if;

  perform 1
  from public.empleados
  where id = p_empleado_id
    and activo = true;

  if not found then
    raise exception 'El empleado no existe o se encuentra inactivo.';
  end if;

  perform 1
  from public.tecnicos
  where id = p_tecnico_id
    and activo = true;

  if not found then
    raise exception 'El técnico no existe o se encuentra inactivo.';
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

  if v_repair_count = 0 then
    raise exception 'Debe existir al menos una reparación.';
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

  v_cotizado_en := least(
    coalesce(p_cotizado_en, v_now),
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
  -- Reparaciones, cotizaciones y auditorías del técnico
  -- ---------------------------------------------------------------------------

  for v_repair_item in
    select repair_item.value
    from jsonb_array_elements(p_reparaciones)
      as repair_item(value)
  loop
    begin
      v_repair_type_id :=
        (v_repair_item ->> 'repair_type_id')::uuid;

      v_parts_amount :=
        round(
          (v_repair_item ->> 'parts_amount')::numeric,
          2
        );

      v_labor_amount :=
        round(
          (v_repair_item ->> 'labor_amount')::numeric,
          2
        );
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

    if v_parts_amount < 0
      or v_labor_amount < 0
      or (v_parts_amount + v_labor_amount) <= 0
    then
      raise exception
        'Los importes de la cotización no son válidos.';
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
      'autorizada',
      v_now,
      v_now
    )
    returning subfolio
    into v_subfolio;

    insert into public.cotizaciones (
      reparacion_id,
      cotizada_por_tecnico_id,
      monto_refacciones,
      monto_honorarios,
      estado_cotizacion,
      creado_en,
      respondido_en
    )
    values (
      v_repair_id,
      p_tecnico_id,
      v_parts_amount,
      v_labor_amount,
      'autorizada',
      v_cotizado_en,
      v_now
    );

    insert into public.auditorias_tecnicos (
      tecnico_id,
      sucursal_id,
      accion,
      folio_id,
      reparacion_id,
      detalle,
      creado_en
    )
    values (
      p_tecnico_id,
      p_sucursal_id,
      'COTIZO_REPARACION',
      p_folio_id,
      v_repair_id,
      format(
        'Registró la cotización del subfolio %s.',
        v_subfolio
      ),
      v_cotizado_en
    );

    v_quotation_total :=
      v_quotation_total +
      v_parts_amount +
      v_labor_amount;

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
  -- Anticipo opcional
  -- ---------------------------------------------------------------------------

  if p_anticipo is not null
    and p_anticipo <> 'null'::jsonb
  then
    if jsonb_typeof(p_anticipo) <> 'object' then
      raise exception 'La información del anticipo no es válida.';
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

    if v_advance_amount <= 0 then
      raise exception 'El anticipo debe ser mayor que cero.';
    end if;

    if v_advance_amount > v_quotation_total then
      raise exception
        'El anticipo no puede superar el total de la cotización.';
    end if;

    if v_advance_method not in (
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
      'Registró la recepción del folio %s con %s reparación(es).',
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

revoke all on function public.crear_recepcion_v1(
  uuid,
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

grant execute on function public.crear_recepcion_v1(
  uuid,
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

comment on function public.crear_recepcion_v1(
  uuid,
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
  'Crea atómicamente una recepción ya cotizada y autorizada.';
