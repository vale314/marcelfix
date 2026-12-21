# Cotización por AI — bloque 2: interfaz y continuidad

Aplica este paquete sobre el proyecto que ya tiene el bloque 1 de cotización
IA aplicado, incluida su migración y los tipos de Supabase actualizados.
La base utilizada es el ZIP `marcelfix-cotizacion-ia-base-20261019-200110.zip`
más los archivos del bloque 1.

## Qué queda conectado

- Recepción admite dos resultados: precio fijo del técnico o rango estimado
  total por reparación con el badge `Cotización por AI`. Se mantienen los
  botones `Cliente acepta` y `Cliente rechaza` para el conjunto completo.
- El anticipo de IA se calcula sobre la suma de los máximos: mínimo 50%,
  redondeado al centavo superior. Ejemplo: máximo $2,000.01 → mínimo $1,000.01.
  El resumen conserva el rango y muestra el saldo como estimado.
- El ticket provisional conserva su formato JSON dentro del PDF e incorpora
  origen, moneda, rangos, anticipo y saldo estimado. El QR y el código de barras
  siguen identificando el mismo folio. Nunca se imprimen los tokens ni las
  credenciales del equipo.
- Guardar una recepción con IA llama a `crear_recepcion_ia_v1` con los rangos
  autenticados por el servidor. El navegador no puede sustituir los importes,
  el equipo o las reparaciones cambiando los campos del formulario.
- En `Solicitudes de cotización` del taller aparece una sección para las
  recepciones guardadas con IA. Se consulta desde la base, tiene paginación y
  se actualiza cada 30 segundos mientras la ventana está visible, además de
  actualizarse al volver a la ventana. No depende del canal de solicitudes en vivo.
- Cada recepción pendiente tiene una URL propia que funciona al recargar.
  Se reutiliza el formulario de refacción, honorarios y NIP del técnico.
  Encima de cada reparación se muestra su subfolio, rango y regla de autorización.
- Al enviar el lote, cada reparación dentro de su rango se autoriza. Cada una
  fuera de su rango queda esperando al cliente, usando las acciones ya existentes.
  La solicitud deja de aparecer como pendiente técnica cuando el lote se guardó.
  Continúan las restricciones de envío del bloque 1.
- Si se pierde la confirmación, el técnico puede reintentar exactamente el mismo
  lote. Los importes quedan bloqueados mientras se recupera la confirmación.

## Los dos plazos

La solicitud en vivo sigue esperando **5 minutos**. Una respuesta técnica nueva
que llega vencida sigue siendo inválida para el canal en vivo.

Completar la recepción tiene un plazo independiente de **2 horas desde la
solicitud original**, definido en `lib/security/live-quotation-token.ts`.
Así, una cotización técnica emitida a tiempo permite capturar cliente, fotos,
seguridad y anticipo después del minuto cinco. Validarla otra vez no renueva
estas dos horas. Una recepción que ya fue guardada persiste en la base; este
plazo corresponde únicamente a completar el borrador del formulario.

Los tokens siguen cifrados y autenticados. Los permisos para una estimación IA
están separados de las respuestas técnicas y no pueden usarse entre solicitudes
o sucursales distintas. En un reintento también se comprueba el origen de la
recepción ya guardada para no confundir una recepción técnica con una de IA.

## Qué todavía falta: bloque 3

**Este paquete todavía no consulta OpenAI ni genera precios reales con IA.**

Al terminar los cinco minutos, `Cotizar con AI` ya es un botón conectado a una
acción del servidor. Esa acción valida sesión, sucursal y plazo; por ahora
informa que el proveedor todavía no está conectado. No crea folios ni inventa
rangos para simular una estimación.

Por eso, en el uso normal aún no se pueden completar nuevas recepciones con IA.
Las vistas y el guardado de rangos quedan preparados para recibir el resultado
del bloque 3. La sección del técnico estará vacía mientras no existan recepciones
de IA guardadas. El pendiente comienza cuando se confirma la recepción completa,
no al pulsar el botón de IA ni al aceptar el rango en un borrador.

El siguiente bloque conectará OpenAI con búsqueda web y una salida validada de
rangos por reparación, usando el CP **49000**. El punto de conexión es
`features/employee/reception/actions/create-ai-reception-quotation.ts`.
El servidor emitirá los rangos con `createAiReceptionQuotationToken`, y devolverá
la cotización con `source: "ai"` y el token como `verificationToken`.
Las claves se configurarán exclusivamente en el servidor durante ese bloque.

## Aplicar

Desde la raíz del proyecto en tu Mac, copia el contenido del ZIP conservando
las rutas. Si lo descargaste con el nombre original:

```bash
cd ~/Developer/clients/marcelfix/marcelfix
git status --short
unzip -o ~/Downloads/marcelfix-cotizacion-ia-bloque-2.zip -d .
```

Este bloque contiene código de interfaz y servidor; utiliza la migración del
bloque 1. No agrega una migración nueva, dependencias ni variables de entorno.

Ejecuta en el proyecto completo:

```bash
npx tsc --noEmit

npx eslint \
  "app/tecnico/(protected)/cotizaciones" \
  features/employee/reception \
  features/technician/quotations \
  features/quotations/lib/reception-quotation.ts \
  lib/security/live-quotation-token.ts

git diff --check
git status --short
```

Si tu servidor de desarrollo estaba abierto, reinícialo para revisar ambas sesiones.

## Comprobar en pantalla

1. Solicita una cotización desde recepción y comprueba el contador de cinco minutos.
2. Si responde el técnico a tiempo, acepta y termina la recepción después del
   minuto cinco. Debe guardar normalmente dentro de las dos horas de continuación.
3. Si nadie responde, pulsa `Cotizar con AI`. Por ahora debe informar que falta
   conectar el proveedor. `Intentar nuevamente` conserva el camino del técnico.
4. Abre `Solicitudes de cotización` en taller: deben seguir funcionando las
   solicitudes en vivo y debe verse la sección de recepciones con IA.
5. Los casos de rangos reales, anticipo de IA y validación técnica completa se
   probarán en pantalla cuando conectemos el proveedor en el bloque 3.

## Verificación realizada aquí

- TypeScript estricto sobre los módulos afectados y sus importaciones, con el
  SDK real de Supabase y declaraciones reducidas para React/Next y bibliotecas
  de interfaz. No equivale al `tsc` de tu proyecto completo.
- 14 casos de servidor ejecutando el código de las acciones, cifrado y SDK real
  contra PostgreSQL local en PGlite con las migraciones del proyecto. Incluyen
  vencimiento, sesión/sucursal, rangos autenticados, NIP, anticipo, recepción
  humana, persistencia, reintentos, origen, cotización técnica y recuperación de fotos.
- 13 casos de componentes y controladores con reloj, canales y respuestas
  controladas: contador, respuesta tardía, botón AI, aceptación/rechazo, cancelación,
  anticipo, resumen, formulario compartido, reintento incierto y paginación.

Las pruebas usan datos desechables locales. No se modificó tu Supabase hospedado.
Aquí no se ejecutaron Next completo, ESLint ni una prueba real en navegador;
por eso están incluidos los comandos y la comprobación manual anteriores.
