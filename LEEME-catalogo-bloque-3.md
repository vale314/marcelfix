# Catálogo, bloque 3: marcas y modelos en el admin

Este paquete continúa los bloques 1 y 2 que ya aplicaste. Agrega la sección **Marcas y modelos** en `/admin/marcas-modelos` y el campo `activo` a las dos tablas del catálogo. No requiere dependencias ni variables de entorno nuevas.

## Qué cambia

- Dos pestañas: marcas y modelos, con sus contadores reales, búsqueda, filtro de estado y páginas de 20 registros. Los contadores de las pestañas incluyen activos e inactivos; el total de resultados de la tabla sí respeta los filtros.
- En marcas se muestra cuántos modelos tiene cada una, incluyendo los inactivos. En modelos se puede filtrar también por el nombre de la marca.
- Al pulsar el nombre o **Editar**, se abre un modal para cambiar el nombre y activar o desactivar ese registro. En el modal de modelo, la marca se muestra como información y no se puede cambiar.
- Las consultas y la edición requieren una sesión de administrador con la verificación de dos pasos completada. El servidor obtiene la identidad del admin de la sesión; el formulario no puede elegirla.
- Una actualización conserva el empleado creador, la sucursal de origen y la fecha de creación. Registra al admin que hizo la última modificación y su fecha. Si otro cambio ocurrió mientras el modal estaba abierto, pide actualizar la lista antes de guardar.

## Regla de disponibilidad acordada

| Situación | Resultado |
| --- | --- |
| Marca y modelo activos | Aparecen para nuevas selecciones del empleado. |
| Modelo inactivo | Deja de aparecer para nuevas selecciones. |
| Marca inactiva | La marca y sus modelos dejan de aparecer para nuevas selecciones. No se cambia el campo `activo` de sus modelos. |
| Modelo activo dentro de una marca inactiva | El admin puede verlo con la indicación **Marca inactiva**; no aparece en recepción. |
| Alta con un nombre que solo existe en registros inactivos | Se permite crear un registro nuevo con otro ID. El empleado no necesita solicitar una reactivación. |
| Alta con un nombre activo equivalente | Se reutiliza el registro activo, como en el bloque anterior. |
| Reactivación o cambio de nombre que coincide con otro registro activo | Se muestra el mensaje de nombre duplicado y no se guarda el cambio. |

La equivalencia mantiene la normalización anterior: mayúsculas/minúsculas y espacios. No se fusionan nombres por parecido. Los modelos son únicos entre los activos de una misma marca; pueden existir modelos con el mismo nombre en marcas distintas.

El filtro **Estado del modelo** corresponde al estado individual del modelo. Por eso un modelo puede figurar como activo junto al aviso de que su marca está inactiva.

## Qué se conserva

No se borran registros ni se reinician datos. Los folios conservan su relación con el modelo y sus textos de marca/modelo guardados al recibirlos. Renombrar o desactivar el catálogo no reescribe esos textos históricos.

Las nuevas solicitudes de cotización comprueban que modelo y marca estén activos. Una cotización ya emitida mediante el flujo protegido del bloque 2 puede continuar su recepción aunque después cambie la disponibilidad o el nombre del catálogo. Se conserva la validación del token y de los demás datos de recepción.

Este ZIP no incluye los componentes del formulario de recepción ni su modal de alta. Así se conserva el ajuste que ya hiciste para que el modal empiece vacío y no rellene automáticamente los campos principales.

## 1. Copiar los archivos

Con el ZIP en Descargas, desde tu proyecto:

```bash
cd ~/Developer/clients/marcelfix/marcelfix

git status --short

unzip -o "$HOME/Downloads/marcelfix-catalogo-bloque-3.zip" -d .
```

El ZIP contiene rutas relativas a la raíz del proyecto. Trae 14 archivos: 12 archivos TypeScript/TSX, una migración y este documento. Los tres archivos existentes que reemplaza son el sidebar del admin, la búsqueda del empleado y la consulta compartida de equipo. Los demás archivos se agregan.

## 2. Revisar y aplicar la migración

Primero revisa qué migraciones están pendientes:

```bash
npx supabase db push --linked --dry-run
```

Con los bloques anteriores aplicados, la nueva migración esperada es:

```text
20261017030000_equipment_catalog_admin.sql
```

Después aplícala:

```bash
npx supabase db push --linked
```

La migración agrega `activo = true` a los registros existentes. Sustituye las dos restricciones de unicidad anteriores por índices únicos que consideran solo los activos y actualiza el RPC de alta para usar esa misma regla. Conserva las claves foráneas, los permisos anteriores y el trigger que protege los datos de creación.

No uses `db reset` ni borres las tablas para aplicar este bloque.

## 3. Regenerar tipos y comprobar el proyecto

Este bloque sí necesita regenerar los tipos porque agrega columnas. El ZIP no incluye una copia editada de `types/database.types.ts`; genera la correspondiente a tu base ya migrada:

```bash
npx supabase gen types typescript --linked --schema public > types/database.types.ts.tmp &&
  test -s types/database.types.ts.tmp &&
  mv types/database.types.ts.tmp types/database.types.ts

npx tsc --noEmit

npx eslint \
  "app/admin/(protected)/marcas-modelos/page.tsx" \
  components/admin/admin-sidebar.tsx \
  features/admin/equipment-catalog \
  features/employee/reception/actions/get-equipment-catalog.ts \
  features/equipment-catalog/queries/get-catalog-equipment.ts

git diff --check
git status --short
```

Si TypeScript dice que no existe `activo`, revisa que la migración se haya aplicado y que después hayas regenerado los tipos de ese mismo proyecto vinculado.

## 4. Probar el comportamiento en la aplicación

Usa datos de prueba y una sesión del admin con 2FA:

1. Abre **Marcas y modelos** en el sidebar. Revisa ambas pestañas, contadores, búsqueda, filtro de estado, filtro de marca y paginación.
2. Edita el nombre de una marca. Verifica que se actualice en el catálogo y en las nuevas búsquedas, mientras un folio anterior conserva su texto original.
3. Edita un modelo. Comprueba que solo puedas modificar su nombre y estado, y que el modal conserve lo escrito si aparece un error de nombre duplicado.
4. Desactiva un modelo. Abre nuevamente la búsqueda del empleado y comprueba que no aparece. Vuelve a darlo de alta con el mismo nombre: debe crear otro ID activo.
5. Desactiva una marca. Comprueba que no aparece en recepción y que tampoco se muestran sus modelos. En el admin deben seguir visibles con sus estados individuales y el aviso **Marca inactiva**.
6. Crea desde recepción una marca con el mismo nombre de la desactivada. Debe permitirse con otro ID. Intentar reactivar la anterior mientras existe la nueva activa debe mostrar el mensaje de duplicado.
7. Prueba un NIP incorrecto y un empleado inactivo en el alta. No deben crearse marcas o modelos parcialmente.
8. Conserva una cotización emitida antes de desactivar el catálogo y termina su recepción. Revisa el folio y su impresión, además del flujo de envío, liquidación y entrega que ya tenías.
9. Comprueba que el modal de alta del empleado siga iniciando vacío y que guardar no seleccione automáticamente el equipo en el formulario principal.

Si una búsqueda del empleado ya estaba abierta al cambiar el catálogo, ciérrala y vuelve a abrirla para consultar de nuevo. No se agrega sincronización en tiempo real entre sesiones.

Consulta opcional de solo lectura para revisar los estados y sus IDs:

```sql
select
  mc.id as modelo_id,
  mc.nombre as modelo,
  mc.activo as modelo_activo,
  ma.id as marca_id,
  ma.nombre as marca,
  ma.activo as marca_activa,
  (mc.activo and ma.activo) as disponible_en_recepcion
from public.modelos_catalogo mc
join public.marcas_catalogo ma on ma.id = mc.marca_id
order by ma.nombre, mc.nombre, mc.creado_en;
```

## Verificación realizada antes de entregar

Pasaron 41 comprobaciones locales dirigidas a este cambio: 13 de SQL, 13 de acciones/consultas, 11 de regresión del flujo de recepción en sucursal, liquidación y entrega, y 4 de interfaz con eventos simulados. Se aplicaron en PGlite las 11 migraciones originales disponibles y las tres del catálogo. Se comprobó la conservación de referencias, textos históricos, permisos, NIP, actualizaciones con revisión, unicidad de activos y recepción de cotizaciones ya emitidas.

También pasó una revisión TypeScript estricta aislada con el SDK real de Supabase y una copia de tipos ampliada localmente con las nuevas columnas. Esa copia no se entrega. El entorno de comprobación utiliza declaraciones de React/Next y transporte HTTP/autenticación simulados; no equivale a ejecutar tu aplicación completa ni el servicio PostgREST alojado.

Quedan para tu proyecto los comandos de TypeScript y ESLint de arriba y la revisión visual/manual. No se ejecutaron pruebas con navegador real, múltiples sesiones concurrentes ni escrituras en tu Supabase.

## Commit cuando todo esté limpio

```bash
git add \
  "app/admin/(protected)/marcas-modelos" \
  components/admin/admin-sidebar.tsx \
  features/admin/equipment-catalog \
  features/employee/reception/actions/get-equipment-catalog.ts \
  features/equipment-catalog/queries/get-catalog-equipment.ts \
  supabase/migrations/20261017030000_equipment_catalog_admin.sql \
  types/database.types.ts \
  LEEME-catalogo-bloque-3.md

git diff --cached --check &&
git commit -m "feat(catalogo): administrar marcas, modelos y disponibilidad"

git status --short
```
