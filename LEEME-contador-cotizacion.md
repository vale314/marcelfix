# MarcelFix: contador de espera de cotización

## Qué cambia

En Empleado → Nueva recepción → Cotización, la pantalla que espera la respuesta
del técnico muestra el tiempo restante en formato `MM:SS`.

El plazo actual de tu código es de **30 minutos**, definido en
`features/employee/reception/actions/create-live-quotation-request.ts` mediante
`requestDurationMilliseconds = 30 * 60 * 1_000`. Este paquete conserva ese valor.

El contador usa `request.expiresAt`, el mismo vencimiento que ya controla la
solicitud. Por eso, si se tardó en conectar con el taller, puede comenzar en
`29:59` o en el tiempo que realmente reste. Si posteriormente cambias la
duración configurada, las nuevas solicitudes mostrarán su nuevo plazo.

Al agotarse el tiempo aparece **«Cotizar con AI» en azul**. Es texto informativo
y queda preparado visualmente para la siguiente fase. La pantalla de expiración
conserva su mensaje y el botón «Intentar nuevamente» existentes.

La respuesta del técnico, cancelación, reintento, aceptación y rechazo conservan
su flujo. El contador se retira al recibir una cotización. Los errores de envío
o conexión mantienen su pantalla habitual; el texto de AI aparece al expirar.

El tiempo se recalcula desde el vencimiento, incluyendo al volver a enfocar la
ventana o cambiar de pestaña. Los intervalos y sus eventos se limpian al salir
del componente. Se conserva el aviso existente sobre no recargar la recepción.

## Archivos incluidos

Tres archivos modificados:

- `features/employee/reception/components/new-reception-form.tsx`: transmite
  el vencimiento y la señal de expiración al componente de cotización.
- `features/employee/reception/components/quotation-step.tsx`: muestra el
  contador y el texto azul.
- `features/employee/reception/hooks/use-live-quotation.ts`: distingue la
  expiración de otros errores mediante `hasExpired`.

Además se incluye este LEEME. Las acciones del servidor, tokens, protocolo,
duraciones y base de datos se conservan. No hay migraciones, dependencias nuevas
ni tipos de Supabase que regenerar.

## Aplicación

Copia el contenido de `marcelfix-contador-cotizacion.zip` en la raíz del proyecto,
respetando las carpetas. Si lo descargaste en Descargas, puedes ejecutar desde
la raíz:

```bash
unzip -o ~/Downloads/marcelfix-contador-cotizacion.zip -d .
```

## Validación en tu proyecto

```bash
npx tsc --noEmit

npx eslint \
  features/employee/reception/components/new-reception-form.tsx \
  features/employee/reception/components/quotation-step.tsx \
  features/employee/reception/hooks/use-live-quotation.ts

git diff --check
git status --short
```

En la aplicación, solicita una cotización y verifica que el contador disminuya.
Prueba recibir la respuesta del taller y cancelar otra solicitud para comprobar
ambos caminos. Cuando una solicitud llegue a su vencimiento, se mostrará el
texto azul junto con el reintento existente.

Validación local realizada: 15 comprobaciones de contador y flujo con hooks,
reloj, acciones y canales realtime simulados. Incluyeron vencimiento, regreso a
la pestaña, limpieza de eventos, respuesta anticipada, respuesta inválida,
cancelación, reintento, aceptación, rechazo y errores de conexión. Pasó
TypeScript aislado con el SDK/tipos reales y declaraciones reducidas de
React/Next; algunas dependencias sin cambios se resolvieron con las copias
previas disponibles del proyecto. El build completo, ESLint y la revisión
visual/realtime con Supabase alojado corresponden a tu proyecto en la Mac.

## Commit

Cuando pasen las comprobaciones:

```bash
git add \
  features/employee/reception/components/new-reception-form.tsx \
  features/employee/reception/components/quotation-step.tsx \
  features/employee/reception/hooks/use-live-quotation.ts \
  LEEME-contador-cotizacion.md

git diff --cached --check &&
git commit -m "feat(empleado): mostrar contador de espera de cotización"

git status --short
```
