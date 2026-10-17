# Admin: equipos y reparaciones

Este paquete implementa `/admin/equipos`, que ya tienes enlazado en el sidebar. Muestra los folios de todas las sucursales, permite abrir cada equipo y entrar a sus reparaciones/subfolios. Usa el diseño y los componentes actuales del empleado para el detalle y sus pestañas.

## Comportamiento

| Elemento | Funcionamiento |
| --- | --- |
| Listado | Una fila por folio: cliente, equipo, sucursal, número total de reparaciones, estado global y acceso al detalle. Incluye equipos entregados. La fecha de recepción se muestra debajo del folio. |
| Búsqueda | Folio, cliente, teléfono, IMEI, marca y modelo guardados en el folio. Conserva los textos históricos del equipo aunque cambie el catálogo. |
| Fecha de recepción | Todas las fechas, hoy, esta semana, este mes o rango personalizado. Por defecto muestra todas las fechas. Usa el calendario y los límites horarios de México que ya utiliza el admin en métricas. |
| Estado | Estado global del folio, no el estado individual de una reparación. |
| Sucursal | Permite consultar una o todas. Incluye sucursales inactivas para conservar la consulta de registros anteriores. |
| Paginación | 10 folios por página, total real y filtros conservados en la URL. Una página fuera de rango vuelve a la primera página. |
| Detalle del folio | Resumen, equipo, cotización, estado físico/fotos y seguridad. Desde resumen o cotización se puede abrir cada subfolio. |
| Detalle de reparación | Problema, diagnóstico, cotización/recotización, estado y evidencias del subfolio, con los cálculos actuales. |

Se omite el filtro de técnico, como acordamos. Los filtros se combinan entre sí. La búsqueda se aplica con **Buscar**; seleccionar estado, sucursal o un período predefinido también aplica el formulario. Al elegir **Personalizado**, captura ambas fechas y pulsa **Buscar**. El rango incluye ambos días.

El módulo es de consulta: no registra respuestas del cliente, pagos, entregas ni cambios técnicos. Conserva los enlaces de WhatsApp y las opciones de impresión que ya muestra el detalle existente. Los enlaces de folio, pestañas, subfolios y regreso permanecen dentro de `/admin/equipos`.

## Autorización y fotografías

Cada consulta verifica una sesión de admin con 2FA (`role = admin`, `aal2`). El listado y los detalles generales consultan con la sesión autenticada y las políticas RLS existentes, sin depender de una cookie de sucursal o de taller.

Las fotografías se firman desde el servidor después de consultar y autorizar el folio/subfolio. Se comprueba que las rutas correspondan a su sucursal y equipo. Si falla una firma, el resto del detalle sigue disponible con un aviso.

Seguridad conserva la vista actual: inicialmente solo envía indicadores de los datos proporcionados, con los valores ocultos. **Mostrar** consulta y descifra únicamente el campo solicitado, después de verificar nuevamente al admin con 2FA. Como `seguridad_folios` ya es privada para el servidor, utiliza el cliente privado autorizado; no agrega permisos de acceso directo a esa tabla.

## Aplicación

El ZIP trae 16 archivos con rutas relativas a la raíz del proyecto: 15 TypeScript/TSX y este documento. Agrega las tres páginas del admin y `features/admin/equipment`. Solo reemplaza dos archivos existentes para permitir navegación y consulta de seguridad del admin mediante propiedades opcionales:

- `features/employee/repairs/components/employee-folio-summary.tsx`
- `features/employee/repairs/components/employee-folio-quotation.tsx`

Si esas propiedades no se pasan, se conservan los enlaces y el comportamiento del empleado. El detalle de reparación ya tenía navegación configurable y modo de consulta, por lo que se reutiliza sin modificarlo.

No requiere migraciones, regenerar tipos, instalar dependencias ni cambiar variables de entorno. Usa el esquema y los tipos actuales del ZIP que enviaste, incluyendo los cuatro bloques del catálogo.

Con el ZIP en Descargas, ejecuta desde tu proyecto:

```bash
cd ~/Developer/clients/marcelfix/marcelfix

git status --short

unzip -o "$HOME/Downloads/marcelfix-equipos-admin.zip" -d .

npx tsc --noEmit

npx eslint \
  "app/admin/(protected)/equipos" \
  features/admin/equipment \
  features/employee/repairs/components/employee-folio-summary.tsx \
  features/employee/repairs/components/employee-folio-quotation.tsx

git diff --check
git status --short
```

Después abre **Equipos / Reparaciones** en el admin, o entra a `/admin/equipos`.

## Revisión manual

1. Consulta **Todas las fechas** y **Todas** las sucursales. Comprueba que aparezcan los folios de distintas sucursales, incluidos los entregados, y que cada folio aparezca una sola vez.
2. Combina búsqueda, período, estado y sucursal. Prueba también teléfono con espacios/guiones, IMEI y marca/modelo juntos. Revisa que limpiar filtros vuelva al listado global.
3. En un rango personalizado, prueba el día de una recepción y un rango sin resultados. La fecha corresponde a recepción, aunque el equipo se haya actualizado o entregado después. Un rango invertido debe mostrar un error.
4. Si tienes más de 10 folios, cambia de página. Los filtros deben conservarse. Prueba una página fuera de rango desde la URL; debe volver a la primera.
5. Abre un equipo de otra sucursal y uno entregado. Revisa todas las pestañas, pagos mostrados, cotización y estado físico. Abre un subfolio desde resumen y desde cotización; sus enlaces deben continuar en el admin.
6. Abre una reparación esperando respuesta del cliente: el admin debe consultar la información sin botones para autorizar o rechazar. Comprueba lo mismo con las acciones técnicas.
7. En seguridad, los datos deben estar ocultos al entrar. Prueba **Mostrar/Ocultar** para un acceso registrado y un equipo sin información de seguridad. Revisa las fotografías y las opciones de impresión que ya utilizabas.
8. Regresa a empleado y técnico. Comprueba que conserven sus enlaces y controles operativos, y que el empleado siga limitado a su sucursal.

El regreso desde un detalle lleva al listado global del admin. La conservación de filtros se aplica a la paginación y a la URL del listado; no se agrega una memoria de filtros entre pantallas.

## Verificación realizada

Pasaron 23 comprobaciones locales dirigidas a este módulo: 14 de integración de acciones/consultas y 9 de interfaz, páginas y fechas. Se aplicaron en PGlite las 15 migraciones reales que enviaste y se probaron filtros combinados, límites de fecha, paginación, folios de distintas sucursales, entregados, pertenencia del subfolio, importes existentes, rutas de fotografías, seguridad y conservación de los registros operativos.

También pasó una revisión TypeScript estricta aislada con el SDK real de Supabase y tus tipos generados actuales. Las comprobaciones usan declaraciones de React/Next y autenticación, HTTP y Storage simulados; no equivalen a ejecutar tu proyecto completo, PostgREST/Storage alojados ni un navegador real. No se hicieron escrituras en tu Supabase. Ejecuta los comandos y la revisión visual/manual anteriores en tu proyecto.

## Commit cuando esté comprobado

```bash
git add \
  "app/admin/(protected)/equipos" \
  features/admin/equipment \
  features/employee/repairs/components/employee-folio-summary.tsx \
  features/employee/repairs/components/employee-folio-quotation.tsx \
  LEEME-equipos-admin.md

git diff --cached --check &&
git commit -m "feat(admin): consultar equipos y reparaciones de todas las sucursales"

git status --short
```
