# MarcelFix: cotización con IA — bloque 1

Este bloque prepara la base de datos y las operaciones del servidor. Todavía no conecta OpenAI ni cambia las pantallas de cotización. El texto azul «Cotizar con AI» sigue como está hasta conectar la interfaz en el siguiente bloque.

El código se preparó sobre el ZIP del 19 de octubre de 2026 y sus 15 migraciones. El proyecto del desarrollador pasó TypeScript y partió con Git limpio.

## Reglas que quedan preparadas

- La recepción con IA guarda el folio, sus subfolios, un rango mínimo/máximo y confianza por reparación, estado físico, fotos, seguridad ya cifrada, anticipo y auditorías del empleado en una transacción.
- Los subfolios quedan en `pendiente_cotizacion`. La IA no crea una cotización técnica ni atribuye una acción a un técnico.
- La bandeja técnica se consulta desde las recepciones guardadas. Una recepción aceptada con IA sigue pendiente después de recargar o cerrar el navegador; no depende del canal en vivo ni de los cinco minutos.
- El técnico envía todas las reparaciones del folio juntas, con su NIP. Se comparan refacciones más honorarios de cada subfolio con el rango que aceptó el cliente.
- Si el total está entre mínimo y máximo, incluidos ambos límites, se autoriza ese subfolio. Si está fuera, queda en `esperando_cliente`.
- Se conserva el flujo existente para aceptar o rechazar la primera cotización técnica fuera del rango. Esto deja disponible la recotización adicional del taller.
- El traslado sigue exigiendo cotización técnica y respuesta de todos los subfolios, con al menos uno autorizado.
- Para recepciones con IA, el anticipo mínimo del traslado conserva la base acordada: la mitad de la suma de máximos de IA de las reparaciones autorizadas. Se mantiene un anticipo y la diferencia se liquida al entregar. Las recepciones sin IA siguen usando el importe técnico autorizado.
- Si todas las reparaciones de IA son rechazadas mientras el equipo está en sucursal, puede devolverse mediante Entregas. Se conserva el saldo a favor existente; este bloque no registra reembolsos.

La pendiente persistente nace al confirmar y guardar la recepción completa. Los borradores previos siguen siendo el formulario de recepción.

## Archivos

1. `supabase/migrations/20261020010000_ai_reception_quotations.sql`: agrega las tres RPC y la vista privada de pendientes. Ajusta las vistas de elegibilidad de traslado y entregas para las recepciones de IA.
2. `types/database.types.ts`: agrega las firmas de las tres RPC.
3. `features/technician/quotations/lib/pending-ai-quotations.ts`: contratos, validación de respuestas, importes en centavos y revisión.
4. `features/technician/quotations/queries/get-workshop-ai-quotations.ts`: consulta paginada y detalle de los pendientes, con sesión del taller.
5. `features/technician/quotations/actions/quote-ai-reception.ts`: confirma la cotización técnica, valida NIP, maneja reintentos y actualiza las vistas afectadas.
6. `features/employee/deliveries/queries/get-employee-deliveries.ts`: exige una llegada física real al consultar una URL anterior de Recibir equipo. Evita presentar una devolución que nunca viajó como si hubiera regresado del taller.

No se agregan tablas ni columnas de precios. Se conservan `monto_minimo`, `monto_maximo` y `nivel_confianza`. Las vistas públicas conservan exactamente sus columnas y el orden previo al catálogo para mantener sus relaciones de PostgREST.

## Aplicar

Desde la raíz del proyecto:

```bash
unzip -o ~/Downloads/marcelfix-cotizacion-ia-bloque-1.zip -d .

npx supabase db push --dry-run
```

Revisa que esté pendiente únicamente `20261020010000_ai_reception_quotations.sql`. Si el proyecto muestra otras migraciones pendientes, revisa primero esa diferencia con el estado remoto.

Aplica la migración:

```bash
npx supabase db push
```

Regenera los tipos desde la base vinculada para dejar el archivo sincronizado:

```bash
npx supabase gen types typescript --linked --schema public > types/database.types.ts.tmp &&
  test -s types/database.types.ts.tmp &&
  mv types/database.types.ts.tmp types/database.types.ts
```

Verifica:

```bash
npx tsc --noEmit

npx eslint \
  features/employee/deliveries/queries/get-employee-deliveries.ts \
  features/technician/quotations/actions/quote-ai-reception.ts \
  features/technician/quotations/lib/pending-ai-quotations.ts \
  features/technician/quotations/queries/get-workshop-ai-quotations.ts

git diff --check
git status --short
```

Después de aplicar este bloque la recepción normal y la cotización en vivo continúan usando su código actual. No se generan presupuestos ni datos de prueba en Supabase. Los nuevos pendientes aparecerán cuando los siguientes bloques conecten el guardado de la recepción con IA y la bandeja.

## Operaciones nuevas

- `crear_recepcion_ia_v1`: recibe la información validada por el servidor. Cada reparación contiene `repair_type_id`, `problem_description`, `minimum_amount`, `maximum_amount` y `confidence`. El servidor deberá comprobar la credencial de la estimación antes de invocarla en el siguiente bloque; los importes no se tomarán directamente de campos editables del navegador.
- `consultar_pendientes_cotizacion_ia_v1`: recibe opcionalmente folio, desplazamiento y límite; devuelve `total` y `requests`. El detalle incluye los rangos y la revisión necesarios para cotizar.
- `cotizar_recepcion_ia_v1`: recibe folio, revisión, reparaciones con `repairId`, `partsCents`, `laborCents`, y el hash del NIP técnico. Confirma el lote completo o revierte todo.

Solo `service_role` ejecuta estas RPC. La acción y las consultas de Next.js comprueban además la sesión del taller. No se amplían permisos de los clientes `anon` o `authenticated`.

El reintento de alta con el mismo folio no duplica recepción ni anticipo. Repetir exactamente la misma cotización técnica recupera lo guardado sin duplicar auditorías. Cambiar importes desde una revisión obsoleta exige volver a consultar la solicitud.

## Validación realizada

- 20 comprobaciones con PostgreSQL embebido (PGlite), reproduciendo las 15 migraciones originales y la nueva: alta atómica, reapertura de la base, rangos inválidos, anticipo, centavos impares, NIP, revisión obsoleta, cotización por subfolio, reintentos, respuesta del cliente, bloqueo/envío real del traslado, recotización posterior, devolución sin traslado, recepción normal y permisos.
- 12 comprobaciones del código nuevo de servidor con el SDK real de Supabase y transporte a esa base: sesión del taller, lectura/detalle, validación de importes, hash del NIP, errores, confirmación perdida, reintento y fallo de caché después del commit.
- 3 comprobaciones de la consulta de entregas con el SDK real y datos de esa base: devolución sin viaje, saldo a favor y URL de una llegada física ya confirmada.
- TypeScript aislado de todos los archivos modificados/nuevos de servidor, con el SDK real y declaraciones reducidas de Next.js/sesión de sucursal.

Las pruebas se ejecutaron en una base local desechable. No se accedió ni se modificó el proyecto remoto. La compilación completa de Next.js, ESLint, las relaciones de PostgREST hospedado y la prueba visual se deben confirmar con los comandos y el entorno del proyecto.

## Siguientes bloques

El bloque 2 conecta rangos en recepción, anticipo, resumen/documentos y la variante del formulario técnico. También separará el plazo de espera de cinco minutos de la credencial necesaria para completar la recepción.

El bloque 3 integra la API de OpenAI con búsqueda web, CP provisional `49000`, referencias originales/compatibles y salida de rango total por reparación. El prompt considerará el precio completo de reparación o refacciones más mano de obra, evitando sumar dos veces el costo.

La aceptación continúa como hoy para la cotización completa. La selección individual de reparaciones queda fuera de esta fase.

## Commit después de las comprobaciones

```bash
git add \
  supabase/migrations/20261020010000_ai_reception_quotations.sql \
  types/database.types.ts \
  features/employee/deliveries/queries/get-employee-deliveries.ts \
  features/technician/quotations/actions/quote-ai-reception.ts \
  features/technician/quotations/lib/pending-ai-quotations.ts \
  features/technician/quotations/queries/get-workshop-ai-quotations.ts \
  LEEME-cotizacion-ia-bloque-1.md

git diff --cached --check &&
git commit -m "feat(cotizaciones): preparar recepción IA y validación técnica"

git status --short
```
