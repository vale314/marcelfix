# MarcelFix — Auditoría de empleados por sucursal

Este paquete agrega `/empleado/auditoria` reutilizando la tabla, filtros, categorías y paginación existentes del administrador.

Incluye siete archivos de código y esta guía. El enlace de Auditoría ya existe en el menú del empleado.

## Instalar

Desde la raíz del proyecto:

```bash
cd ~/Developer/clients/marcelfix/marcelfix

unzip -o "$HOME/Downloads/marcelfix-auditoria-empleado.zip"
```

Este bloque usa las tablas y relaciones existentes. **No requiere migraciones, regenerar tipos, agregar dependencias ni nuevas variables de entorno.**

Después valida:

```bash
npx tsc --noEmit

npx eslint \
  "app/empleado/(protected)/auditoria/page.tsx" \
  features/employee/audits \
  features/admin/audits/components/audits-filters.tsx \
  features/admin/audits/components/audits-pagination.tsx \
  features/admin/audits/components/employee-audits-table.tsx

git diff --check
git status --short
```

Abre **Auditoría** en la interfaz del empleado.

## Comportamiento

- Muestra fecha y hora, empleado, acción, categoría, folio/subfolio y detalle, con el diseño del admin.
- Consulta únicamente `auditorias_empleados` de la sucursal de la sesión firmada.
- Busca por folio o subfolio y filtra por empleado y categoría. Conserva los filtros al cambiar de página; muestra diez registros por página y ordena del más reciente al más antiguo.
- El selector contiene empleados con actividad en esa sucursal. Los inactivos conservan su historial y se identifican como tales. Un identificador ajeno a ese catálogo se descarta como filtro.
- Incluye las acciones recientes de recepción de regreso, liquidación y entrega al cliente; utiliza el catálogo de categorías existente del admin.
- El botón **Actualizar auditoría** consulta de nuevo los registros.
- La pantalla distingue entre historial vacío y un error de consulta. Una sesión vencida redirige al login de empleado.
- La página es de consulta. Las operaciones del sistema continúan generando sus auditorías mediante sus acciones y transacciones existentes.

## Archivos

Nuevos:

```text
app/empleado/(protected)/auditoria/page.tsx
features/employee/audits/components/employee-audits-refresh.tsx
features/employee/audits/lib/branch-audit-filters.ts
features/employee/audits/queries/get-branch-employee-audits.ts
```

Componentes existentes reutilizados:

```text
features/admin/audits/components/audits-filters.tsx
features/admin/audits/components/audits-pagination.tsx
features/admin/audits/components/employee-audits-table.tsx
```

Estos tres componentes reciben ahora una propiedad opcional `basePath`. Su valor predeterminado sigue siendo `/admin/auditorias`; la página del empleado pasa `/empleado/auditoria`. Los filtros y enlaces de cada interfaz permanecen en su propia ruta.

La consulta del empleado usa el cliente privado del servidor después de verificar la sesión de sucursal. Selecciona únicamente los datos necesarios; el selector de empleados consulta identificador, nombre y estado activo. El filtro por sucursal se aplica también al obtener ese selector.

La búsqueda utiliza alias separados para filtrar folio y subfolio, conservando sus datos de presentación. Referencia del patrón: [PostgREST 14: filtros OR entre relaciones](https://docs.postgrest.org/en/v14/references/api/resource_embedding.html#or-filtering-across-embedded-resources).

## Revisar en el navegador

1. Entra a una sucursal y abre Auditoría. Comprueba los registros recientes de recepción, liquidación y entrega.
2. Busca un folio y un subfolio; al buscar el subfolio, su folio debe seguir visible en la misma fila.
3. Cambia empleado, categoría y página. Limpiar filtros debe volver a `/empleado/auditoria`.
4. Cambia de sucursal y comprueba que aparezca su propio historial.
5. Abre las auditorías del admin: sus filtros y páginas deben continuar bajo `/admin/auditorias`, tanto en Empleados como en Técnicos.

## Validación realizada

- TypeScript estricto con el SDK real de Supabase y definiciones de framework para la verificación local.
- Once comprobaciones de consultas y acceso con el SDK real y un fixture SQL basado en la migración original: aislamiento por sucursal, filtros, búsqueda, catálogo de empleados, paginación, sesión vencida, fallos de consulta y lectura sin modificar registros.
- Seis comprobaciones de componentes con fixtures de React/Next: tabla, filtros, navegación del empleado, compatibilidad de rutas del admin, estados vacío/error y actualización.

Estas comprobaciones son aisladas. Ejecuta TypeScript, ESLint y la revisión visual en tu proyecto del Mac; no se hicieron consultas al Supabase alojado para esta verificación.

## Commit después de validar

```bash
git add \
  "app/empleado/(protected)/auditoria/page.tsx" \
  features/employee/audits \
  features/admin/audits/components/audits-filters.tsx \
  features/admin/audits/components/audits-pagination.tsx \
  features/admin/audits/components/employee-audits-table.tsx \
  LEEME-auditoria-empleado.md

git diff --cached --check &&
git commit -m "feat(empleado): agregar auditoría por sucursal"

git status --short
```
