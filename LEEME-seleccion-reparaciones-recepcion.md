# Selección de reparaciones al aceptar la cotización

Este cambio se aplica después de los tres bloques de cotización con AI que ya
están integrados. Funciona con cotizaciones del técnico y con estimaciones de AI.

## Comportamiento

- Cada reparación cotizada muestra una casilla. Todas aparecen seleccionadas al
  recibir una cotización nueva.
- El empleado puede desmarcar lo que el cliente no aceptó y volverlo a marcar.
- El total se actualiza inmediatamente. En AI se actualizan el mínimo y el máximo.
- El anticipo mínimo corresponde al 50 % del total seleccionado; en AI, al 50 %
  del máximo seleccionado. Se redondea al centavo superior cuando hace falta.
- El resumen y el ticket incluyen solamente las seleccionadas.
- Solo las seleccionadas se registran en la base de datos. Las desmarcadas no
  generan subfolios, cotizaciones, estimaciones ni registros de rechazo.
- Si no queda ninguna seleccionada, «Cliente acepta» se deshabilita y el servidor
  impide crear una recepción vacía. «Cliente rechaza» conserva el flujo actual.
- Durante la confirmación se bloquean los cambios de selección.
- Una recepción creada con AI aparece en la bandeja del taller únicamente con
  las reparaciones seleccionadas. El técnico sigue confirmando sus precios
  antes de que se pueda enviar el equipo al taller.

La solicitud original sigue cotizándose completa. La selección ocurre cuando
el cliente ya puede ver los precios.

## Aplicar

1. Descomprime el ZIP sobre la raíz de MarcelFix, respetando las carpetas y
   reemplazando los cuatro archivos existentes. Si lo descargaste en Descargas:

```bash
cd ~/Developer/clients/marcelfix/marcelfix
unzip -o ~/Downloads/marcelfix-seleccion-reparaciones-recepcion.zip
```

   Ajusta la ruta del ZIP si lo guardaste en otra carpeta.
2. Ejecuta desde la raíz del proyecto:

```bash
npx tsc --noEmit

npx eslint \
  features/employee/reception/actions/create-reception.ts \
  features/employee/reception/components/new-reception-form.tsx \
  features/employee/reception/components/quotation-step.tsx \
  features/quotations/lib/reception-quotation.ts

git diff --check
```

3. Si el servidor estaba detenido, inícialo con `npm run dev`. Inicia una
   recepción nueva para comprobar la selección.

Este bloque no requiere migraciones, regeneración de tipos de Supabase,
dependencias adicionales ni cambios en las variables de entorno.

## Archivos

| Archivo | Cambio |
| --- | --- |
| `features/employee/reception/components/quotation-step.tsx` | Casillas controladas, total seleccionado, conteo y bloqueo de aceptación vacía. |
| `features/employee/reception/components/new-reception-form.tsx` | Conserva la selección durante el formulario y la aplica al anticipo, resumen, envío y pantalla de impresión. |
| `features/quotations/lib/reception-quotation.ts` | Filtra una cotización para calcular y presentar solo los conceptos elegidos, conservando su origen. |
| `features/employee/reception/actions/create-reception.ts` | Valida los IDs contra la solicitud autenticada y guarda únicamente los elegidos con sus precios originales. |

## Comprobación manual

Haz primero estas comprobaciones con cotización del técnico y después con AI:

1. Solicita tres reparaciones y confirma que las tres casillas estén marcadas
   cuando se reciba la cotización.
2. Desmarca una. Comprueba que su precio siga visible para comparar y que el
   total deje de incluirlo. En AI deben cambiar ambos extremos del rango.
3. Vuelve a marcarla y comprueba que el total se restaure.
4. Desmarca todas. Comprueba que el total sea cero y no se pueda aceptar.
5. Selecciona dos y acepta. Completa los siguientes pasos. Comprueba que el
   anticipo mínimo se calcule únicamente sobre esas dos reparaciones.
6. En el resumen verifica que solo aparezcan las dos seleccionadas y el mismo
   total que se mostró al aceptarlas.
7. Guarda con el NIP del empleado. Comprueba que la pantalla de éxito y el
   ticket muestren solo esas dos reparaciones.
8. Consulta el folio desde Reparaciones. Debe contener dos subfolios, sin una
   reparación rechazada o pendiente correspondiente a la que desmarcaste.
9. En el caso de AI, abre su solicitud persistente en el taller: debe contener
   únicamente esas dos reparaciones. Cotízalas y comprueba el flujo de
   autorización o espera por el cliente según sus rangos.
10. Comprueba una recepción aceptando todas y otra rechazando el lote completo.

Ejemplo de cálculo con precios ficticios: si las reparaciones del técnico cuestan
$650, $400 y $900, y se seleccionan la primera y la tercera, el total es $1,550
y el anticipo mínimo es $775. Si en AI sus rangos seleccionados son $500–$1,000
y $700–$1,300, el total estimado es $1,200–$2,300 y el mínimo de anticipo es $1,150.

## Validaciones del servidor y reintentos

El formulario envía `selectedRepairTypeIds`. El servidor exige al menos un ID,
rechaza IDs ajenos, repetidos y formatos inválidos, y obtiene los precios y las
descripciones de los tokens originales. Recortar la selección no permite
modificar importes ni introducir reparaciones que no fueron cotizadas.

La cotización original y sus tokens se conservan completos para su validación.
Solo se filtran las reparaciones que se pasan a los RPC de recepción existentes.
Los formularios anteriores que no envían el nuevo campo conservan la aceptación
del lote completo que tenían antes de este cambio.

Si se repite el guardado con la misma selección, se recupera el mismo folio.
Si ese folio ya fue creado con otra selección, se devuelve un error para
consultar la recepción guardada; no se reemplazan sus reparaciones. Esta
comprobación también se hace después del RPC para cubrir envíos simultáneos.

## Verificación realizada

- 17 comprobaciones nuevas de servidor con PostgreSQL local mediante PGlite,
  usando los RPC y las migraciones existentes: selección parcial para ambos
  orígenes, importes firmados, anticipos, persistencia, bandeja del taller,
  envío, entradas inválidas, recuperación e intentos simultáneos.
- 12 comprobaciones nuevas del formulario y componentes con un entorno
  controlado: selección inicial, cambios, totales, bloqueo, resumen y ticket.
- 14 comprobaciones previas de servidor y 15 de componentes y flujo existentes.
- Tipado estricto del código afectado en el entorno aislado de comprobación.

En total, 58 comprobaciones locales. No se hicieron llamadas de pago a OpenAI
ni cambios en tu Supabase. La comprobación completa de Next.js, ESLint y la
revisión en el navegador se realizan en tu proyecto con los comandos y pasos
anteriores.
