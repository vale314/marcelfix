# MarcelFix — Entregas al cliente y recepción en sucursal

Paquete basado en `marcelfix-entregas-empleado-base.zip`. Incluye 15 archivos de código y esta guía, con rutas relativas al proyecto.

## Qué queda conectado

- **Recibir equipo:** equipos enviados de regreso por el taller, búsqueda, escáner QR/barras existente, revisión de reparaciones y confirmación física con NIP. Actualiza el traslado de regreso y cambia el folio de `en_transito` a `listo_para_entregar`.
- **Entregas:** únicamente equipos recibidos físicamente en la sucursal de la sesión. Incluye métricas reales, búsqueda, orden, cinco equipos por página y detalle.
- **Liquidación:** muestra el saldo exacto y permite registrar el pago recibido en efectivo, tarjeta o transferencia, con NIP del empleado y auditoría. El equipo permanece listo para entregar.
- **Entrega al cliente:** observaciones opcionales, confirmación física y una nueva confirmación con NIP. Guarda empleado, fecha y observaciones; cambia el folio a `entregado` y registra otra auditoría.
- **Detalle de reparación:** reutiliza diagnóstico, cotización y fotos existentes, con navegación de regreso a Entregas o Recibir equipo y en modo de consulta.
- La confirmación de recepción y la entrega siguen siendo consultables al volver a abrir sus URLs. Los equipos entregados salen del listado de pendientes.

El menú ya incluía las dos rutas; no se modifica el sidebar.

## Instalar

Desde tu repositorio en el Mac:

```bash
cd ~/Developer/clients/marcelfix/marcelfix

unzip -o "$HOME/Downloads/marcelfix-entregas-empleado.zip"
```

### 1. Aplicar la migración nueva

Aplica **una vez** el contenido de:

```text
supabase/migrations/20261016010000_customer_deliveries_and_branch_receipts.sql
```

Puedes ejecutarlo en el SQL Editor de tu proyecto Supabase. Si llevas el historial de migraciones sincronizado con la CLI, puedes usar:

```bash
npx supabase db push --linked
```

La migración agrega dos vistas y tres RPC públicas, accesibles únicamente con `service_role`:

```text
folios_pendientes_recepcion_sucursal_v1
folios_entregas_sucursal_v1

recibir_equipo_sucursal_v1
registrar_liquidacion_folio_v1
entregar_equipo_cliente_v1
```

Conserva el esquema existente de folios, pagos, traslados y auditorías.

### 2. Regenerar los tipos

Hazlo después de aplicar el SQL. El paquete usa las nuevas vistas y RPC y necesita esos tipos.

```bash
npx supabase gen types typescript --linked --schema public > types/database.types.ts.tmp &&
  test -s types/database.types.ts.tmp &&
  mv types/database.types.ts.tmp types/database.types.ts

rg -n 'recibir_equipo_sucursal_v1|registrar_liquidacion_folio_v1|entregar_equipo_cliente_v1|folios_entregas_sucursal_v1' types/database.types.ts
```

### 3. Verificar en el proyecto

```bash
npx tsc --noEmit

npx eslint \
  "app/empleado/(protected)/entregas" \
  "app/empleado/(protected)/recibir-equipo" \
  features/employee/deliveries \
  features/employee/repairs/components/employee-repair-detail.tsx

git diff --check
git status --short
```

No necesitas agregar variables de entorno ni dependencias. Se utiliza el escáner ya instalado para el taller (`WorkshopReceiptScanner` y `@zxing/browser`).

## Reglas de cobro y acceso

El servidor obtiene la sucursal de la sesión firmada. El NIP identifica a un empleado activo del catálogo global existente. El NIP y su hash no se devuelven en las confirmaciones.

La base de datos vuelve a calcular el saldo dentro de la transacción. Solo cobra reparaciones finalizadas con cotización inicial autorizada y adicionales autorizados. Las reparaciones rechazadas quedan en cero. Una estimación de IA o un adicional pendiente no habilitan la liquidación ni la entrega.

Cada operación bloquea el folio y valida su estado actual. La liquidación y la entrega verifican además la revisión de importes y pagos mostrada en pantalla. Un presupuesto cambiado exige actualizar y revisar de nuevo. Las restricciones existentes impiden una segunda liquidación del mismo folio.

La liquidación cobra todo el saldo pendiente en una operación. Si ya existe una liquidación y reaparece deuda por una modificación posterior, la pantalla solicita revisión al administrador.

Un anticipo superior al total final se muestra como **saldo a favor**. La entrega se permite al no existir deuda; este bloque no registra devoluciones de dinero.

Pago y auditoría, recepción y auditoría, o entrega y auditoría se confirman juntos. Una falla revierte la operación completa. Si se pierde la respuesta, la pantalla pide actualizar y revisar el registro antes de repetir.

## Probar el recorrido completo

1. Confirma desde el taller un envío de regreso a la sucursal.
2. En empleado, abre **Recibir equipo**, escanea el folio o búscalo, revisa sus reparaciones, marca la llegada física y confirma con NIP.
3. El equipo aparece en **Entregas**. Revisa el total, anticipo y saldo; abre una reparación para consultar diagnóstico, cotización y fotos.
4. Si hay deuda, selecciona el método de pago y confirma la liquidación con NIP. Debe mostrarse el empleado que la registró y el saldo actualizado.
5. Registra observaciones si corresponde, marca la entrega física y confirma con el NIP del empleado que entrega. Puede ser otro empleado.
6. Reabre la URL: debe conservar empleado, fecha y confirmación de entrega. El equipo ya no debe aparecer entre los pendientes y debe contar en **Entregados hoy**.

## Validación del paquete

Pasaron 34 comprobaciones aisladas:

- 11 de SQL aplicando las diez migraciones originales y la nueva sobre PostgreSQL embebido: permisos, estados, cálculos, NIP, sucursal, duplicados, revisión obsoleta y rollback ante falla de auditoría.
- 13 de consultas y acciones usando el SDK real de Supabase contra el fixture SQL: recorrido completo, aislamiento por sucursal, paginación, importes, errores de consulta, pérdida de respuesta y caché.
- 10 de interacciones de componentes con fixtures de React/Next: bloqueo por deuda, confirmación física, NIP independiente, doble envío, actualización del saldo, errores y pantallas de éxito.

También pasó TypeScript estricto con el SDK real y definiciones de framework para esta verificación. Las comprobaciones del proyecto completo y la prueba visual en el navegador se deben ejecutar en tu Mac con los comandos anteriores; no se aplicaron cambios al Supabase alojado desde este entorno.
