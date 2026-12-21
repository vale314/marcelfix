# MarcelFix · Ganancias V1

**Guía de integración y pruebas · 21 de diciembre de 2026**

La entrega parte de `marcelfix-ganancias-20261218-233112.zip`. Incluye el panel del dueño, el cálculo comercial en PostgreSQL de Supabase y los cambios de recepción, taller, autorización y cobro. Las 16 migraciones originales se conservan. Se añaden nueve en `supabase/migrations/`.

**En el proyecto compartido ya están instaladas las 25 migraciones.** El 21 de diciembre se aplicaron los nueve bloques de Ganancias en `ybygjfzwfihcfrepuwzs`. La copia del código usa las mismas versiones que el historial remoto. No ejecutes de nuevo los SQL ni `db push` en ese proyecto. El ZIP del 21 sustituye al del 19. Conserva la configuración de tu Mac y usa la misma base que Netlify.

**En la aplicación nueva, las cotizaciones quedan en pausa hasta que el dueño active el motor.** Para la primera activación exige una regla general y una por cada subcategoría existente. El catálogo inicial tiene 8 categorías y 40 subcategorías. Los importes de las pruebas son ficticios y las migraciones nunca los aplican por defecto.

## 1. Incorporar el código

Elige una de las dos opciones. El ZIP ya incluye el parche aplicado.

- **Proyecto completo.** Descomprime `MarcelFix_Ganancias_21dic.zip` en otra carpeta y entra a `marcelfix/`. Conserva el repositorio original y sus archivos de entorno aparte.
- **Repositorio existente.** Si tienes cambios locales, guárdalos primero. Desde una rama limpia basada en el ZIP original, valida el parche. Si hay conflictos, revisa los archivos afectados antes de continuar.

```bash
git switch -c feature/ganancias-v1
git apply --check "$HOME/Downloads/MarcelFix_Ganancias_21dic.patch" &&
  git apply --index "$HOME/Downloads/MarcelFix_Ganancias_21dic.patch"
git diff --cached --stat
```

Si ya aplicaste la entrega del 19, usa el proyecto completo en una carpeta nueva. No superpongas las dos carpetas de migraciones ni apliques el parche del 21 encima del anterior.

### En tu Mac con la base compartida

Conserva tu archivo `.env.local` fuera del control de versiones. Si elegiste el ZIP, copia el archivo desde tu carpeta de trabajo original a la carpeta descomprimida. Desde la raíz que contiene `package.json`, ejecuta `npm ci` y luego `npm run dev`. Pasa directamente a la sección 3. Las modificaciones desde esta instancia o desde Netlify llegan a la misma base de datos. Cierra las versiones antiguas antes de activar el motor. La activación es permanente y afecta a todos los clientes de esa base.

## 2. Solo para pruebas en otra base aislada

Usa las dependencias del proyecto. Para el entorno local completo se requiere Docker con la CLI de Supabase. Si ya tienes una instancia aislada con las 16 migraciones originales, comprueba primero el historial. Al iniciar una instancia local nueva, Supabase puede instalar las 25 de una vez.

```bash
npm ci
npx supabase start
npx supabase migration list --local
npx supabase db push --local --dry-run
```

Si la lista corresponde a la copia local prevista, instala las migraciones pendientes.

```bash
npx supabase db push --local
```

Configura en `.env.local` las variables de la instancia de pruebas. Se reutilizan `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SECRET_KEY`, `MARCELFIX_ACCESS_CODE_SECRET` y `MARCELFIX_WORKSHOP_EMAIL`. Usa el secreto compatible con los NIP y datos cifrados de esa instancia. El respaldo de IA conserva su configuración anterior en `config/openai-quotation.env.example`. Mantén las claves del servidor fuera del navegador y del control de versiones.

```bash
npm run lint
npx tsc --noEmit
npm run build
npm run dev
```

Las migraciones no crean cuentas de acceso. En la copia de pruebas se necesita una sesión de administrador con segundo factor, el taller, un técnico, una sucursal y un empleado activos. El módulo reutiliza el rol de administrador existente. Cualquier otra cuenta que conserve ese rol y complete MFA también tendrá acceso. La activación no cambia las cuentas.

## 3. Configurar y comprobar

1. Abre **Administrador → Ganancias** en `/admin/ganancias`. Guarda la regla general. El simulador muestra el resultado sin emitir una cotización.
2. Completa las bases de las subcategorías. **Copiar general** crea una copia que puedes ajustar antes de guardar. Una edición posterior de la general no altera esas copias.
3. Si corresponde, crea excepciones con las marcas y los modelos del catálogo. En cada reparación se usa una sola regla. El modelo tiene prioridad sobre la marca, la marca sobre la subcategoría y la general queda como respaldo. Un fijo de cero confirmado también es una regla válida.
4. Revisa el contador de pendientes y confirma la activación. La activación es permanente. Las reglas siguen siendo editables para cotizaciones nuevas. Si se da de alta otra subcategoría, la general cubre el intervalo hasta que el dueño le asigne una base.
5. Consulta los cambios en `/admin/auditorias?tipo=ganancias`. El historial conserva los valores anteriores y nuevos sin registrar la identidad del administrador.

### Ejemplo de control en pesos mexicanos

En una copia de prueba, usa una fórmula de $150 más 15 % de los honorarios, con mínimo de $200 y máximo de $1,500. También se puede aplicar el porcentaje sobre honorarios más refacciones. Los límites son opcionales. El redondeo se aplica al precio final de cada subfolio, hacia el peso superior.

| Concepto | Cotización inicial | Después del adicional |
| --- | ---: | ---: |
| Refacciones acumuladas | $700.00 | $1,100.00 |
| Honorarios acumulados | $300.00 | $405.00 |
| Ganancia antes del redondeo, con límites | $200.00 | $210.75 |
| Precio al público | $1,200.00 | $1,716.00 |
| Saldo tras un anticipo de $600 | $600.00 | $1,116.00 |

El taller captura $400 adicionales de refacciones y $105 de honorarios. La sucursal solicita autorización por **$516 adicionales**. Una aceptación permite continuar. El rechazo excluye toda la reparación del cobro y conserva los demás subfolios. Si el precio no cambia, la aprobación automática requiere que el técnico confirme el mismo alcance.

### Respaldo de IA

El técnico tiene prioridad durante cinco minutos. Los rangos de IA ya son precios al público. El anticipo mínimo se calcula con la mitad de la suma de los máximos seleccionados, redondeando hacia arriba al centavo. El sistema guarda la regla al emitir y espera los costos reales del taller. La venta dentro del rango, incluidos ambos extremos, se autoriza automáticamente. Fuera del rango se pide la decisión del cliente. Ningún equipo sale con subfolios sin resolver y un rechazo total impide el traslado.

## 4. Revisar los cambios por bloque

| Bloque | Qué revisar |
| --- | --- |
| 001–002 | Tablas privadas, importes adicionales, validaciones, regla aplicable y copia histórica por reparación. |
| 003–004 | Protección del historial, activación, permisos, simulación y gestión en `features/admin/ganancias/`. |
| 005–006 | Emisión, verificación de la cotización, selección de subfolios, anticipo y ruta de IA. Véanse `features/quotations/server/commercial-prices.ts` y `lib/security/live-quotation-token.ts`. |
| 007–008 | Adicionales, decisión del cliente, requisitos de traslado y saldos de entrega. |
| 009 | Compatibilidad con registros anteriores, indicador de activación y consulta del detalle para el dueño. |

**Compatibilidad.** Si ya existen folios o cotizaciones, se conservan los montos y un disparador suma las dos partes en los nuevos adicionales. Solo en una instalación sin folios ni cotizaciones se usa una columna generada. Mientras el motor esté inactivo en la base compartida, las llamadas de la versión anterior pueden seguir completando operaciones. La activación cierra esta compatibilidad con el formato anterior. Una versión desactualizada no podrá emitir precios después de la activación. Los importes históricos no se reparten a ojo. El código de aplicación omite la escritura directa de `monto_recotizacion` en ambas variantes.

## 5. Evidencia y repetición

Se ensayó con PostgreSQL 17 local, datos sintéticos y roles de prueba. La CLI de Supabase instaló las 25 migraciones en una base nueva. También se ensayó la actualización desde las 16 originales con cuatro adicionales anteriores sin desglose. Pasaron ESLint, TypeScript y la compilación de Next.js.

| Prueba | Resultado observado |
| --- | --- |
| Motor | 11 casos de la especificación, 4 variantes y 17 entradas inválidas. |
| Permisos y reglas | Se denegaron accesos ajenos, se bloqueó la activación con 39 de 40 y se revirtió la edición cuando falló el historial. |
| Precios y cobro | Una regla modificada no alteró el presupuesto anterior. Se impidió entregar con deuda. Un rechazo dejó $400 a favor en el caso de dos reparaciones. |
| IA | Se validaron ambos extremos, un subfolio pendiente bloqueó el traslado y tres máximos de $2,800 exigieron $1,400. |
| Dos cajas | Una sola liquidación de $800.50. La segunda operación recibió una revisión desactualizada. |
| Aplicación local | Panel en Chromium con simulación y vista de 390 px. Acciones de cotización conectadas a PostgreSQL con sesiones simuladas. QR, barras y ticket en PDF de 58 mm sin importes internos. |

Para repetir la batería usa una base **desechable**, recién migrada, con nombre que comience en `mf_prueba_`, sin folios ni reglas. Configura las variables de conexión de `psql` para esa base local. Las pruebas 01 y 02 revierten sus datos. La 03 confirma operaciones y la 04 usa dos sesiones contra el caso preparado por la 03.

```bash
set -e
psql -X -v ON_ERROR_STOP=1 -f supabase/tests/ganancias/01_motor.sql
psql -X -v ON_ERROR_STOP=1 -f supabase/tests/ganancias/02_reglas.sql
psql -X -v ON_ERROR_STOP=1 -f supabase/tests/ganancias/03_recorrido.sql
python3 supabase/tests/ganancias/04_concurrencia.py
```

Para el segundo recorrido, usa una copia desechable llamada `mf_prueba_legado` con las primeras 16 migraciones y sin folios. Ejecuta `supabase/tests/ganancias/compatibilidad/antes.sql`, aplica las nueve migraciones de ganancias en orden y ejecuta, en orden, `supabase/tests/ganancias/compatibilidad/despues.sql`, `02_reglas.sql` y `supabase/tests/ganancias/compatibilidad/cliente_anterior.sql`. Esta última prueba activa el motor en la base desechable. Nunca cargues los datos de prueba en la base del cliente.

## 6. Verificación de la actualización compartida

Se conservaron los 7 folios, 11 cotizaciones, 4 adicionales anteriores y 10 pagos. Las huellas de 54 definiciones de funciones, vistas y conjuntos de columnas antes del cambio y de 96 después coincidieron con las copias de prueba correspondientes. Las pruebas de escritura y activación se hicieron solo en bases aisladas. El respaldo entregado contiene el código original y el esquema reconstruido. Excluye filas, cuentas, archivos de Storage y secretos.

- El sitio previsto es `marcelfix-sistema.netlify.app`. Su compilación comprueba la configuración pública de Supabase. Si se cambia de proyecto en el futuro, revisa también `scripts/verificar-supabase.mjs`.
- Comprueba el acceso real del dueño con MFA, guarda la regla general y las 40 bases y revisa las excepciones. Comprueba que tanto la Mac como el sitio abran la nueva versión antes de confirmar la activación.
- Con el motor activo, realiza una recepción con dos navegadores. Comprueba la respuesta del taller por Realtime, el precio comercial en sucursal, el anticipo, la autorización de adicionales y el saldo. Revisa también las fotos, la IA secundaria y la impresión física.
- Si aparece una diferencia de importes, detén las altas y concilia folios, pagos y comprobantes. Antes de la activación, la versión anterior del sitio sigue siendo compatible con esta base. Tras la activación, mantén una versión con soporte de Ganancias y corrige el origen del problema. Evita borrar la fecha de activación o sobrescribir importes históricos.
