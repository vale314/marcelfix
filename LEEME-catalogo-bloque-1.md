# MarcelFix — Catálogo de marcas y modelos: bloque 1

Este bloque prepara la base de datos del catálogo aprobado. La migración es nueva y aditiva; parte de las once migraciones compartidas del proyecto.

## Archivos

- `supabase/migrations/20261017010000_equipment_catalog.sql`: esquema, restricciones, permisos y operación transaccional de alta.
- Este documento: explicación, instalación y comprobaciones.

`types/database.types.ts` debe regenerarse desde tu proyecto después de aplicar la migración. No se incluye una versión escrita a mano.

## Qué agrega

### Marcas y modelos

`marcas_catalogo` contiene:

- `id`: UUID.
- `nombre`: texto visible, de 1 a 120 caracteres y con espacios normalizados.
- `nombre_normalizado`: clave calculada por PostgreSQL para comparar nombres.
- `creado_por_empleado_id`: empleado que realizó el alta.
- `sucursal_origen_id`: sucursal desde la que se realizó el alta.
- `creado_en` y `actualizado_en`: fechas.
- `actualizado_por_admin_id`: usuario de Supabase Auth responsable de la última edición administrativa, inicialmente NULL.

`modelos_catalogo` contiene los mismos campos y añade `marca_id`.

El catálogo comienza completamente vacío. Las altas corresponden a empleados identificados por NIP; la interfaz administrativa permitirá corregir los registros en el bloque 3.

La sucursal de origen es trazabilidad. El catálogo es global y no se filtra por esa sucursal al buscar equipos.

### Duplicados e integridad

- Una marca tiene un único nombre normalizado.
- Un modelo tiene un único nombre normalizado dentro de su marca.
- Se normalizan espacios y diferencias entre mayúsculas y minúsculas.
- También se contemplan espacios no separables habituales al copiar texto.
- Se conservan signos y palabras: `S24`, `S24+` y `S24 Ultra` son modelos diferentes.
- No hay corrección aproximada, fusiones ni selección automática por parecido.
- Las claves calculadas no pueden enviarse o modificarse como texto libre.
- Las claves foráneas conservan las relaciones con marca, empleado, sucursal y usuario administrativo.
- La identidad del creador, la sucursal de origen, el UUID y la fecha de creación se protegen frente a cambios.

Los índices únicos resuelven los conflictos en PostgreSQL. La operación utiliza `ON CONFLICT DO NOTHING` y una lectura posterior del registro existente; no modifica su creador cuando se repite una solicitud.

### Relación con folios

Se agrega `folios.modelo_catalogo_id UUID NULL`, con clave foránea e índice.

Los folios existentes conservan NULL. La migración no modifica sus textos, fechas, estados, pagos ni auditorías, y no elimina registros.

Los nombres históricos de `folios.marca` y `folios.modelo` seguirán siendo independientes de las correcciones del catálogo. La futura referencia permitirá agrupar por el nombre actualizado del catálogo.

### Operación de alta

`crear_equipo_catalogo_v1` recibe:

- `p_sucursal_id`: sucursal obtenida de la sesión validada en Next.js.
- `p_nip_hash`: HMAC que calculará el servidor con el mecanismo actual de MarcelFix.
- `p_modelo_nombre`: nombre del modelo.
- `p_marca_id`: opcional, cuando se selecciona una marca existente.
- `p_marca_nombre`: opcional, cuando se escribe una marca nueva.

Debe proporcionarse una de las dos alternativas de marca. Los argumentos opcionales permiten omitir la alternativa que no se utiliza, sin forzar conversiones de tipos en la futura llamada con el cliente de Supabase.

La función verifica sucursal y empleado activos. La marca nueva y su primer modelo se crean dentro de la misma transacción. Si falla el modelo, tampoco queda creada esa marca. Si ya existe el registro equivalente, devuelve sus identificadores y nombres originales.

La respuesta contiene `brand`, `model`, `brandCreated` y `modelCreated`. No contiene NIP ni hash.

Esta operación todavía no está conectada a la interfaz: se utilizará desde la Server Action del bloque 2.

### Permisos

- RLS queda habilitado en ambas tablas.
- El rol `anon` no puede consultar ni escribir en ellas.
- El rol `authenticated` solo puede leer cuando corresponde a un administrador con `aal2`, reutilizando el helper de seguridad existente.
- Los clientes autenticados no pueden insertar, editar ni borrar directamente.
- La operación de alta solo puede ejecutarse como `service_role` desde el servidor.
- El servidor tendrá permisos de inserción y edición limitados a las columnas necesarias; no recibe permisos de borrado o truncado en estas tablas.
- La edición registra un usuario existente de Supabase Auth y actualiza su fecha mediante trigger. La validación de rol administrativo y segundo factor en cada operación de edición se conectará en las Server Actions del bloque 3, antes de usar el cliente privilegiado.

Como sucede con los RPC operativos actuales, la función de alta recibe la sucursal de un servidor de confianza. La cookie firmada de sucursal se comprobará en Next.js; PostgreSQL no puede leer esa cookie del navegador.

## Aplicación

Ejecuta los comandos desde la raíz del proyecto en tu Mac.

### 1. Extraer y revisar

```bash
unzip -o "$HOME/Downloads/marcelfix-catalogo-bloque-1.zip"

git diff --check
git status --short

npx supabase db push --linked --dry-run
```

El resultado del dry run debe mostrar únicamente la nueva migración `20261017010000_equipment_catalog.sql` como pendiente. Si aparecen migraciones anteriores pendientes o errores de historial, comparte la salida para revisar esa diferencia antes de aplicar.

### 2. Aplicar la migración

```bash
npx supabase db push --linked
```

Confirma la aplicación de la nueva migración cuando lo solicite la CLI. Este comando actualiza el esquema del proyecto vinculado.

### 3. Regenerar tipos y comprobar el proyecto

```bash
npx supabase gen types typescript --linked --schema public > types/database.types.ts.tmp &&
  test -s types/database.types.ts.tmp &&
  mv types/database.types.ts.tmp types/database.types.ts

rg -n 'marcas_catalogo|modelos_catalogo|modelo_catalogo_id|crear_equipo_catalogo_v1' \
  types/database.types.ts

npx tsc --noEmit

git diff --check
git status --short
```

En este bloque no se modifican archivos de aplicación TypeScript ni componentes, por lo que no hay archivos nuevos de interfaz para pasar a ESLint.

### 4. Comprobación opcional de solo lectura en SQL Editor

```sql
select 'marcas_catalogo' as tabla, count(*) as registros
from public.marcas_catalogo
union all
select 'modelos_catalogo', count(*)
from public.modelos_catalogo;

select count(*) as folios,
       count(modelo_catalogo_id) as folios_con_catalogo
from public.folios;

select conname, pg_get_constraintdef(oid) as definicion
from pg_constraint
where conrelid = 'public.folios'::regclass
  and conname = 'fk_folios_modelo_catalogo';

select r.rolname,
       has_function_privilege(
         r.rolname,
         'public.crear_equipo_catalogo_v1(uuid,text,text,uuid,text)',
         'execute'
       ) as puede_ejecutar_alta
from pg_roles r
where r.rolname in ('anon', 'authenticated', 'service_role')
order by r.rolname;
```

Después de este bloque, ambas tablas deben tener cero registros y los folios anteriores deben conservar `modelo_catalogo_id` en NULL. La ejecución del alta debe estar permitida solo para `service_role`.

## Validación realizada antes de entregar

Se ejecutaron las once migraciones originales y esta migración en PostgreSQL embebido mediante PGlite, con fixtures locales para los roles y las funciones de Supabase Auth.

- 19 comprobaciones del catálogo: migración sobre datos anteriores, alta, reutilización de duplicados, identidad, normalización, permisos, RLS, claves foráneas, edición, colisiones y reversión completa ante fallos.
- 11 comprobaciones de los flujos existentes de recepción en sucursal, liquidación y entrega al cliente, ejecutadas con el nuevo catálogo instalado.
- También se comprobó la recepción original con reparación, cotización, anticipo y auditorías, manteniendo su referencia al catálogo en NULL.

Las pruebas no utilizan tu proyecto remoto. PGlite ejecuta las consultas en una conexión: no se presenta como una prueba de concurrencia entre sesiones. La integridad ante duplicados se apoya en las restricciones únicas de PostgreSQL.

La comprobación completa de TypeScript se ejecutará en tu repositorio, después de regenerar los tipos con el esquema real.

## Resultado de este bloque y continuación

Queda preparada la base de datos y disponible la función de alta para el servidor. El formulario continúa con su implementación actual hasta instalar el bloque 2; todavía no aparecerán el modal nuevo ni las pestañas administrativas.

Después de aplicar y validar, comparte el resultado de TypeScript y el estado de Git. Continuaremos con el buscador propio, el modal y la integración con la cotización.

## Referencias técnicas

- [Supabase CLI: db push, dry run y proyecto vinculado](https://supabase.com/docs/reference/cli/supabase-db-push).
- [PostgreSQL: unicidad de índices y conflictos entre transacciones](https://www.postgresql.org/docs/17/index-unique-checks.html).
