# MarcelFix V1: equipos reparados por marca

## Qué agrega

Un bloque debajo de «Actividad por periodo», dentro de Admin → Métricas, con:

- Total de equipos reparados para los filtros seleccionados.
- Tabla de marcas ordenada de mayor a menor cantidad de equipos.
- Número de equipos, porcentaje del total y barra horizontal por marca.
- Mensaje cuando no hay resultados y aviso propio si falla esta consulta.

Utiliza los filtros existentes de periodo, sucursal y empleado.

## Regla del conteo

Se consideran las auditorías de técnicos con acción `FINALIZO_REPARACION` y
subfolio identificado. Esa acción ya se registra al finalizar una reparación.
Cada folio se cuenta una sola vez dentro del rango seleccionado, aunque tenga
varios subfolios finalizados. Basta con una reparación finalizada; las demás
reparaciones del equipo pueden seguir pendientes o haber sido rechazadas.

- **Fecha:** fecha de la auditoría de finalización, con los mismos límites de
  día de Ciudad de México del módulo actual.
- **Sucursal:** sucursal de recepción del folio.
- **Empleado:** empleado que recibió y registró el equipo.
- **Marca:** texto histórico guardado en `folios.marca`.

Ejemplo: Centro + Ana + octubre cuenta por marca los equipos recibidos por Ana
en Centro con al menos una reparación finalizada en octubre, aunque su recepción
haya ocurrido antes y su entrega al cliente ocurra después.

Un folio con un subfolio finalizado en octubre y otro en noviembre cuenta una
vez en cada mes. En un rango que incluya ambos meses, cuenta una sola vez.

Los equipos entregados siguen participando si su finalización pertenece al
periodo. Los equipos con todas sus reparaciones rechazadas quedan fuera. Los
registros antiguos sin auditoría de finalización no se reconstruyen a partir
de su estado actual o de su última fecha de modificación.

Se agrupan diferencias de mayúsculas, espacios y formas equivalentes de Unicode.
Se conserva como etiqueta la primera variante histórica encontrada en el rango.
Las correcciones o desactivaciones posteriores del catálogo no reescriben estas
marcas históricas ni eliminan sus equipos del conteo.

Los porcentajes se muestran con hasta un decimal; por redondeo, la suma visual
puede diferir ligeramente del 100 %.

## Archivos incluidos

Modificados:

- `app/admin/(protected)/page.tsx`
- `features/admin/metrics/components/metrics-criteria.tsx`

Nuevos:

- `features/admin/metrics/lib/brand-repairs.ts`
- `features/admin/metrics/queries/get-repaired-equipment-by-brand.ts`
- `features/admin/metrics/components/repaired-equipment-by-brand.tsx`
- `LEEME-metricas-marcas.md`

Las consultas y los componentes de las métricas anteriores se conservan. La
nueva consulta usa el cliente autenticado y los permisos/RLS existentes; realiza
lecturas y recopila las auditorías en páginas de 1,000 registros. Un error de
esta lectura se presenta dentro del bloque de marcas, conservando los otros
bloques del dashboard.

## Aplicación

Descomprime `marcelfix-metricas-marcas.zip` y copia su contenido en la raíz del
proyecto, respetando las carpetas. Si lo descargaste en Descargas, también puedes
ejecutar desde la raíz del proyecto:

```bash
unzip -o ~/Downloads/marcelfix-metricas-marcas.zip -d .
```

Este bloque no requiere migraciones, cambios de permisos, nuevas dependencias ni
regeneración de `types/database.types.ts`.

## Comprobaciones en tu proyecto

```bash
npx tsc --noEmit

npx eslint \
  "app/admin/(protected)/page.tsx" \
  features/admin/metrics/lib/brand-repairs.ts \
  features/admin/metrics/queries/get-repaired-equipment-by-brand.ts \
  features/admin/metrics/components/repaired-equipment-by-brand.tsx \
  features/admin/metrics/components/metrics-criteria.tsx

git diff --check
git status --short
```

Abre `/admin` con la sesión del administrador y comprueba:

1. El bloque aparece debajo de la gráfica y conserva el diseño del módulo.
2. Cambiar periodo, sucursal y empleado actualiza también la tabla de marcas.
3. Un equipo con varios subfolios finalizados en el rango cuenta una sola vez.
4. Un rango sin finalizaciones muestra cero y su mensaje de ausencia de datos.
5. Las tarjetas y tablas anteriores conservan sus cifras y funcionamiento.

Validación local realizada: 14 comprobaciones de consultas/conteos utilizando
el SDK real de Supabase y PostgreSQL local (PGlite), con las 15 migraciones
suministradas y transporte HTTP/sesión simulados; 5 comprobaciones de composición
de componentes/dashboard con renderizado de framework simulado. Pasó TypeScript
aislado con el SDK y los tipos reales de la base, y declaraciones reducidas de
React/Next. El build completo, ESLint y la revisión visual de la aplicación con
Supabase alojado deben verificarse en tu proyecto con las instrucciones anteriores.

## Commit

Cuando las comprobaciones anteriores pasen:

```bash
git add \
  "app/admin/(protected)/page.tsx" \
  features/admin/metrics/lib/brand-repairs.ts \
  features/admin/metrics/queries/get-repaired-equipment-by-brand.ts \
  features/admin/metrics/components/repaired-equipment-by-brand.tsx \
  features/admin/metrics/components/metrics-criteria.tsx \
  LEEME-metricas-marcas.md

git diff --cached --check &&
git commit -m "feat(admin): mostrar equipos reparados por marca en métricas"

git status --short
```
