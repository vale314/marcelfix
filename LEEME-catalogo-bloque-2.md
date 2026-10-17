# MarcelFix — Catálogo propio, bloque 2: recepción

Este paquete conecta la recepción con el catálogo global del bloque 1. Requiere que ya esté aplicada `20261017010000_equipment_catalog.sql` y que `types/database.types.ts` sea la versión que generaste después de esa migración.

## Qué vas a ver

- Marca y modelo se buscan en Supabase mientras escribes. Los modelos corresponden a la marca seleccionada y las listas tienen paginación.
- El enlace **¿No encuentras tu equipo? Agrégalo al catálogo.** abre el modal. Permite elegir una marca existente o registrar una marca nueva con su primer modelo.
- El alta pide el NIP del empleado. La sucursal se obtiene de su sesión y la operación reutiliza `crear_equipo_catalogo_v1`, que conserva el responsable y la fecha. Los nombres equivalentes reutilizan el registro existente según las restricciones del bloque 1.
- Al guardar, el modal se cierra y quedan seleccionados la marca y el modelo. Se conservan los demás datos capturados. Las otras sucursales pueden encontrar ese registro al consultar nuevamente.
- Para continuar se necesita seleccionar un modelo real del catálogo. El antiguo modo de captura libre se sustituye por el alta desde el modal.
- Se conserva el formulario de ocho pasos y el flujo de cotización del técnico, cliente, fotografías, seguridad, anticipo e impresión.

La sección administrativa **Marcas y modelos** corresponde al bloque 3 y todavía no está incluida.

## Cómo se guarda

Antes de emitir una cotización nueva, el servidor verifica el modelo y su marca en el catálogo. El identificador viaja dentro de la solicitud protegida que ya utiliza el sistema.

Al registrar la recepción se guardan los textos cotizados en `folios.marca` y `folios.modelo`, junto con `folios.modelo_catalogo_id`. El identificador procede del token verificado; no de un identificador enviado libremente en el formulario final.

Las solicitudes protegidas emitidas antes de instalar este bloque siguen admitidas hasta su vencimiento habitual. Esas recepciones pueden conservar la referencia nula. Los folios anteriores mantienen sus textos y su referencia actual. Una corrección posterior del catálogo conserva los textos que ya fueron cotizados.

La nueva migración reemplaza la definición de `crear_recepcion_v1`, conservando su firma y su transacción. Agrega la validación de la referencia y su inserción en el folio. El guardado de reparaciones, cotizaciones, fotos, seguridad, pagos y auditorías permanece dentro de esa misma transacción.

## Archivos para revisar

Todos los nombres son rutas relativas a la raíz de tu proyecto.

| Archivo | Función del cambio |
| --- | --- |
| `features/equipment-catalog/lib/equipment-catalog.ts` | Tipos compartidos, normalización de nombres y validación de la respuesta del alta. |
| `features/equipment-catalog/queries/get-catalog-equipment.ts` | Consulta privada del modelo y su marca para validar la cotización. |
| `features/equipment-catalog/components/catalog-autocomplete.tsx` | Selector por identificador con búsqueda, teclado, estados de carga, errores y paginación. |
| `features/employee/reception/actions/get-equipment-catalog.ts` | Sustituye MobileAPI por consultas internas con sesión de sucursal. |
| `features/employee/reception/hooks/use-equipment-catalog.ts` | Coordina las consultas, espera breve al escribir y descarta respuestas de búsquedas anteriores. |
| `features/employee/reception/actions/create-catalog-equipment.ts` | Valida el alta, obtiene la sucursal de la sesión y envía el hash del NIP al RPC existente. |
| `features/employee/reception/components/create-catalog-equipment-modal.tsx` | Modal de alta con NIP, recuperación de errores y bloqueo de envíos repetidos. |
| `features/employee/reception/components/equipment-information-step.tsx` | Conecta los selectores y el modal con los campos existentes del equipo. |
| `features/employee/reception/components/new-reception-form.tsx` | Mantiene el modelo seleccionado en los ocho pasos y exige una selección del catálogo. |
| `features/employee/reception/actions/create-live-quotation-request.ts` | Comprueba que el modelo exista y sus nombres correspondan antes de proteger la solicitud. |
| `features/quotations/lib/live-quotation-protocol.ts` | Incorpora `catalogModelId`, opcional para solicitudes anteriores. |
| `lib/security/live-quotation-token.ts` | Valida el identificador cuando viene incluido en el token. |
| `features/employee/reception/actions/create-reception.ts` | Agrega a `p_equipo` el identificador procedente de la solicitud protegida. |
| `supabase/migrations/20261017020000_reception_equipment_catalog.sql` | Guarda la referencia dentro de la transacción original de recepción. |

El paquete contiene esos 14 archivos y este LEEME. No incluye una copia de tus tipos generados ni dependencias de desarrollo. No requiere instalar paquetes nuevos ni cambiar las variables de entorno. La recepción ya no utiliza `MOBILEAPI_API_KEY`; los campos históricos de identificación permanecen disponibles.

## Instalar en tu Mac

Desde la raíz del proyecto:

```bash
cd ~/Developer/clients/marcelfix/marcelfix

unzip -o "$HOME/Downloads/marcelfix-catalogo-bloque-2.zip" -d .

npx supabase db push --linked --dry-run
```

Como el bloque 1 ya está aplicado, la migración nueva esperada es `20261017020000_reception_equipment_catalog.sql`. Si aparecen otras migraciones pendientes, revisa ese listado antes de aplicar el conjunto.

```bash
npx supabase db push --linked
```

Esta migración no borra datos, no agrega marcas de ejemplo y no modifica los folios anteriores. Tampoco se debe volver a crear manualmente la función de alta del bloque 1.

Los tipos que acabas de generar ya contemplan las tablas y el RPC del catálogo. Como la firma de recepción permanece igual, este bloque no requiere volver a generarlos. Si prefieres actualizar tu archivo con tu procedimiento habitual:

```bash
npx supabase gen types typescript --linked --schema public > types/database.types.ts.tmp &&
  test -s types/database.types.ts.tmp &&
  mv types/database.types.ts.tmp types/database.types.ts
```

## Verificar en tu proyecto

```bash
npx tsc --noEmit

npx eslint \
  features/equipment-catalog \
  features/employee/reception/actions/get-equipment-catalog.ts \
  features/employee/reception/actions/create-catalog-equipment.ts \
  features/employee/reception/actions/create-live-quotation-request.ts \
  features/employee/reception/actions/create-reception.ts \
  features/employee/reception/hooks/use-equipment-catalog.ts \
  features/employee/reception/components/equipment-information-step.tsx \
  features/employee/reception/components/create-catalog-equipment-modal.tsx \
  features/employee/reception/components/new-reception-form.tsx \
  features/quotations/lib/live-quotation-protocol.ts \
  lib/security/live-quotation-token.ts

git diff --check
git status --short
```

Reinicia tu servidor de desarrollo si estaba ejecutándose durante la instalación.

## Pruebas manuales del bloque

1. Abre una nueva recepción con el catálogo vacío. Las listas deben mostrar que todavía no hay registros, sin un error del proveedor externo.
2. Abre el modal y registra una marca con su primer modelo. Prueba primero un NIP incorrecto y luego uno válido. El error conserva los nombres; el NIP se limpia después de la respuesta.
3. Comprueba que el modelo quede seleccionado al cerrar el modal y que color, IMEI, serie y los demás datos capturados permanezcan.
4. Agrega otro modelo seleccionando la misma marca existente. Prueba también una variante con mayúsculas o espacios repetidos de un registro ya guardado: debe reutilizar el registro equivalente. Modelos distintos como S24, S24+ y S24 Ultra permanecen distintos.
5. Desde otra sucursal, busca el registro nuevo. Los resultados se actualizan al consultar o enfocar nuevamente el selector.
6. Escribe una marca o un modelo sin seleccionar una opción. Debes seleccionar o agregar el registro para continuar.
7. Completa los ocho pasos con una cotización real del técnico, fotos, seguridad y anticipo. Vuelve desde el resumen a editar el equipo: se pide una nueva cotización y se conservan los demás datos del formulario.
8. Registra la recepción y comprueba el resumen, las fotos, el acceso a seguridad con las reglas actuales y los documentos de impresión.
9. Abre un folio anterior: debe conservar su información. Prueba después un recorrido habitual de traslado, recepción y entrega.

Consulta de solo lectura opcional en Supabase para revisar las últimas recepciones:

```sql
select
  f.folio,
  f.marca as marca_registrada,
  f.modelo as modelo_registrado,
  f.modelo_catalogo_id,
  mc.nombre as marca_catalogo_actual,
  mo.nombre as modelo_catalogo_actual,
  f.creado_en
from public.folios f
left join public.modelos_catalogo mo on mo.id = f.modelo_catalogo_id
left join public.marcas_catalogo mc on mc.id = mo.marca_id
order by f.creado_en desc
limit 20;
```

## Comprobaciones realizadas al preparar el paquete

- Revisión estricta y aislada de TypeScript con tus tipos actualizados y el SDK real de Supabase. React y Next utilizan declaraciones de prueba en esa revisión.
- 6 comprobaciones del servidor con el SDK real, respuestas HTTP simuladas y los tokens reales de cotización: sesión, búsquedas, NIP hasheado, errores del alta, selección válida y compatibilidad con la respuesta del técnico.
- 10 comprobaciones de hooks y eventos simulados: búsquedas atrasadas, paginación, selección explícita, modal, NIP, envíos repetidos y conservación de los datos en los ocho pasos.
- 8 comprobaciones de recepción en PostgreSQL embebido, aplicando las 11 migraciones originales y una representación de las tablas del catálogo necesarias para la referencia. Incluyen transacción, referencia, textos, pagos, fotos, seguridad, reintentos y solicitudes anteriores.
- 11 comprobaciones adicionales de regresión de recepción en sucursal, liquidación y entrega con la nueva definición de recepción instalada.

Estas 35 comprobaciones locales no sustituyen el TypeScript y ESLint completos de tu proyecto ni las pruebas visuales en tu navegador. El RPC de alta y sus permisos pertenecen al bloque 1 ya aplicado; no se volvieron a implementar en este paquete. No se ejecutaron escrituras contra tu proyecto remoto al preparar esta entrega.
