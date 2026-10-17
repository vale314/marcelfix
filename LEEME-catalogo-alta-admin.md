# Catálogo: agregar equipos desde el admin

Este paquete se aplica después de los bloques 1, 2 y 3 del catálogo que ya tienes funcionando.

En **Admin → Marcas y modelos** agrega el botón **Agregar nuevo equipo**. Abre un modal con el diseño del empleado: aviso inicial, marca existente o nueva, modelo, cancelar y guardar. No pide NIP; identifica al creador mediante la sesión del administrador con 2FA.

El modal empieza vacío cada vez que se abre. Al guardar, actualiza la lista y sus contadores, conservando los filtros actuales. Si el equipo ya existe activo, se reutiliza y se muestra el mensaje correspondiente. Los registros nuevos quedan activos y disponibles también para recepción.

## 1. Copiar los archivos

Con el ZIP en Descargas:

```bash
cd ~/Developer/clients/marcelfix/marcelfix

git status --short

unzip -o "$HOME/Downloads/marcelfix-catalogo-alta-admin.zip" -d .
```

El ZIP trae 9 archivos con rutas relativas a la raíz: 7 TypeScript/TSX, una migración y este documento. Reemplaza la página de marcas/modelos, el texto de tabla vacía y el hook de búsqueda. Agrega dos acciones y dos componentes del admin.

## 2. Aplicar la migración

```bash
npx supabase db push --linked --dry-run
```

Con los bloques anteriores aplicados, la nueva migración esperada es:

```text
20261017040000_admin_equipment_catalog_creation.sql
```

Después aplícala:

```bash
npx supabase db push --linked
```

La migración permite distinguir estos dos orígenes en marcas y modelos:

| Origen del alta | Empleado creador | Sucursal de origen | Admin creador |
| --- | --- | --- | --- |
| Empleado | Obligatorio | Obligatoria | Vacío |
| Admin | Vacío | Vacía | Obligatorio |

Se agrega `creado_por_admin_id`, relacionado con el usuario de Auth. Los campos de empleado/sucursal permiten nulos para las altas del admin, y una restricción exige uno de los dos orígenes completos. No se asigna un empleado ni una sucursal ficticios al administrador.

El trigger conserva inmutable el creador original, también cuando es un admin. Los registros anteriores mantienen sus datos de creación, los IDs y las referencias de los folios. No se borran ni reinician datos.

El nuevo RPC `crear_equipo_catalogo_admin_v1` crea la marca y el modelo en una sola transacción y solo puede ejecutarse desde el servidor con `service_role`. La acción valida sesión de admin y 2FA y obtiene de ella el ID del creador; no acepta un creador elegido por el formulario.

El RPC del empleado conserva su firma, la comprobación de NIP y la sucursal. También se conservan las reglas del bloque 3: solo activos en las búsquedas; nombres inactivos pueden volver a darse de alta con otro ID; duplicados activos reutilizan sus registros y no cambian su creador.

## 3. Regenerar tipos y revisar el proyecto

Regenera los tipos después de aplicar la migración. Este paquete no incluye un `database.types.ts` editado a mano:

```bash
npx supabase gen types typescript --linked --schema public > types/database.types.ts.tmp &&
  test -s types/database.types.ts.tmp &&
  mv types/database.types.ts.tmp types/database.types.ts

npx tsc --noEmit

npx eslint \
  "app/admin/(protected)/marcas-modelos/page.tsx" \
  features/admin/equipment-catalog \
  features/employee/reception/hooks/use-equipment-catalog.ts

git diff --check
git status --short
```

Si TypeScript no reconoce `crear_equipo_catalogo_admin_v1`, confirma que hayas aplicado la migración y regenerado los tipos del mismo proyecto vinculado.

No hay dependencias ni variables de entorno nuevas. No uses `db reset`.

## Reutilización del buscador

El hook existente permite ahora recibir, como segundo argumento opcional, las funciones de búsqueda. El empleado conserva las originales por defecto. El modal del admin le pasa consultas propias con sesión administrativa y RLS; no necesita una cookie de sucursal ni NIP para buscar o crear.

No se reemplazan el modal ni los campos del formulario del empleado. Se conserva el ajuste que ya hiciste para que su alta sea independiente del formulario principal.

## Prueba manual

1. Abre **Marcas y modelos** con el admin y pulsa **Agregar nuevo equipo**. Debe verse el mismo diseño de la captura del empleado, con marca y modelo, sin campo de NIP.
2. Selecciona una marca existente, escribe un modelo y guarda. Debe aparecer en el catálogo; los contadores se actualizan según el registro creado. Si mantienes filtros que lo excluyen, limpia los filtros para verlo.
3. Elige **Marca nueva**, escribe ambos nombres y guarda. Debe crear la marca y su modelo.
4. Intenta agregar de nuevo un equipo activo equivalente. Debe reutilizarlo y mostrar **Este equipo ya existe en el catálogo**.
5. Cierra y abre otra vez el modal. Debe empezar vacío, con **Marca existente** seleccionada.
6. Busca desde recepción el equipo agregado por el admin. Debe estar disponible. El empleado debe seguir necesitando su NIP para crear otros equipos.
7. Desactiva un modelo y vuelve a darlo de alta con el mismo nombre. Debe permitirse con otro ID, conservando el registro anterior.
8. Revisa que editar nombre/estado y consultar los folios anteriores siga funcionando.

Consulta opcional de solo lectura para revisar quién creó cada registro:

```sql
select nombre, creado_por_admin_id, creado_por_empleado_id, sucursal_origen_id
from public.modelos_catalogo
order by creado_en desc;
```

## Verificación realizada

Pasaron 21 comprobaciones locales: 8 SQL, 7 de integración de acciones/consultas y 6 de interfaz/hooks con eventos simulados. Se aplicaron en PGlite las 11 migraciones originales disponibles y las cuatro del catálogo. Se comprobó la conservación de registros anteriores, el origen del alta, las restricciones de permisos, duplicados, activos, compatibilidad con el NIP del empleado y recepción de equipos creados por admin.

También pasó una revisión TypeScript estricta aislada, con el SDK real de Supabase y una copia local de tipos con los cambios previstos de la migración. Esta copia no se entrega. Las pruebas usan autenticación/transporte HTTP y React/Next simulados; no son una ejecución del proyecto completo, de PostgREST alojado ni de un navegador real. Ejecuta los comandos y la revisión visual anteriores en tu proyecto.

## Commit cuando lo hayas comprobado

```bash
git add \
  "app/admin/(protected)/marcas-modelos/page.tsx" \
  features/admin/equipment-catalog/actions/create-admin-catalog-equipment.ts \
  features/admin/equipment-catalog/actions/search-admin-catalog-options.ts \
  features/admin/equipment-catalog/components/create-admin-catalog-button.tsx \
  features/admin/equipment-catalog/components/create-admin-catalog-modal.tsx \
  features/admin/equipment-catalog/components/catalog-tables.tsx \
  features/employee/reception/hooks/use-equipment-catalog.ts \
  supabase/migrations/20261017040000_admin_equipment_catalog_creation.sql \
  types/database.types.ts \
  LEEME-catalogo-alta-admin.md

git diff --cached --check &&
git commit -m "feat(admin): agregar equipos al catálogo sin NIP"

git status --short
```
