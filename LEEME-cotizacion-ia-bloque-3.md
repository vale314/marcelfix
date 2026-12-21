# Cotización por AI — bloque 3: OpenAI y búsqueda web

Aplica este ZIP sobre los bloques 1 y 2 ya instalados. Incluye únicamente los
archivos nuevos o modificados de este bloque. También incorpora el ajuste del
botón azul y acomoda los rangos en pantallas pequeñas.

## Activar en tu proyecto

1. Copia los archivos a la raíz del proyecto conservando las rutas. Si el ZIP
   quedó en Descargas con el nombre original:

   ```bash
   cd ~/Developer/clients/marcelfix/marcelfix
   git status --short
   unzip -o ~/Downloads/marcelfix-cotizacion-ia-bloque-3.zip -d .
   ```

2. Entra a [OpenAI Platform](https://platform.openai.com/), selecciona tu proyecto
   de desarrollo y crea una [clave de API](https://platform.openai.com/api-keys).
   El proyecto debe tener acceso al modelo y facturación de API habilitada.
   Se utiliza la API de OpenAI; iniciar sesión en ChatGPT no configura esta clave.

3. Abre tu `.env.local` existente y agrega estas variables, sustituyendo únicamente
   el marcador de la clave por tu clave real:

   ```dotenv
   OPENAI_API_KEY=PEGA_AQUI_TU_CLAVE_DE_API
   OPENAI_QUOTATION_MODEL=gpt-6-luna
   AI_WORKSHOP_POSTAL_CODE=49000
   ```

   El archivo `config/openai-quotation.env.example` sirve como referencia.
   Conserva las variables de Supabase y los secretos que ya tenías. La clave
   pertenece al servidor: no uses un nombre `NEXT_PUBLIC_*`, no la incluyas en
   Git y no hace falta compartirla en el chat.

4. Reinicia el servidor de desarrollo para cargar las variables:

   ```bash
   npm run dev
   ```

El modelo inicial es `gpt-6-luna`, configurable desde la variable de entorno.
Si tu proyecto no tiene acceso, elige un modelo disponible para esa cuenta que
soporte Responses, búsqueda web, salida estructurada y razonamiento `low`.
No hay un cambio automático de modelo que pueda alterar el costo sin que lo veas.

Para pasar después a la cuenta del cliente, configura su clave de API en el
servidor correspondiente y verifica acceso al modelo y facturación de ese
proyecto. Manteniendo esas condiciones, el flujo y las tablas siguen iguales.

## Qué hace la consulta

Después de los cinco minutos del técnico, `Cotizar con AI` llama a la acción
del servidor. Se validan sesión, sucursal, solicitud cifrada y plazo.

Se hacen dos llamadas a Responses para el lote completo:

1. Investigación con búsqueda web obligatoria. El prompt prioriza el CP 49000,
   referencias mexicanas, piezas originales y después compatibles, así como
   precios de instalación o reparación completa. Debe distinguir qué incluye
   cada precio para no sumar dos veces refacción o mano de obra.
2. Conversión de la evidencia a JSON estructurado. Se validan MXN, CP, IDs
   exactos, lote completo, rangos positivos, centavos, confianza y referencias.

Se usa la búsqueda web integrada de OpenAI. No se integra por separado una API
de Google. El código exige que la respuesta incluya una búsqueda completada y
fuentes utilizables; no acepta una respuesta basada únicamente en memoria.

Cada reparación devuelve un rango TOTAL mínimo/máximo, sin columnas nuevas de
refacciones u honorarios para IA. Si falta evidencia para una sola reparación,
no se ofrece al cliente una estimación parcial. Se conserva la opción de volver
a solicitar la cotización completa al técnico.

Las referencias se muestran como enlaces junto al rango y se conservan en el
resumen y el ticket provisional generado durante esa recepción. Los enlaces
deben proceder de las fuentes devueltas por la búsqueda, con protocolo HTTPS y
sin credenciales. Una única fuente o dominio limita la confianza a baja.
Esto comprueba procedencia y estructura; la exactitud comercial de los precios
debe contrastarse en la prueba real y después con el técnico.

La tabla existente continúa guardando rangos y confianza. No se agregó una
tabla para un historial de referencias web; los pendientes persistentes del
técnico siguen mostrando los rangos guardados, como en el bloque 2.

## Flujo que se mantiene

- El cliente acepta o rechaza el conjunto de reparaciones.
- Al aceptar, continúa la captura normal de cliente, estado físico, fotos,
  seguridad y anticipo. El anticipo mínimo sigue siendo el 50% de la suma de
  los máximos, redondeado al centavo superior.
- El folio se crea cuando se confirma toda la recepción con NIP del empleado.
  Generar una estimación o aceptarla en el borrador no crea un folio.
- Guardada la recepción, aparece en la bandeja persistente del técnico con sus
  rangos por subfolio. La IA no crea una cotización técnica ni una auditoría
  ficticia de un técnico.
- El técnico cotiza refacción y honorarios de todas las reparaciones con su NIP.
  Dentro del rango se autoriza; fuera, tanto por abajo como por arriba, espera
  la respuesta del cliente. Esta primera cotización técnica no consume la
  recotización adicional posterior.
- El envío al taller sigue bloqueado mientras falte esa cotización técnica o
  las respuestas requeridas del cliente. Debe existir una reparación autorizada.
- El anticipo de IA conserva la regla del máximo inicial acordado; una diferencia
  posterior se liquida al entregar, usando el flujo ya existente.
- Continúan los cinco minutos de espera en vivo y las dos horas para completar
  el borrador desde la solicitud original. Al terminar la búsqueda se revisan
  nuevamente sesión y plazo antes de emitir la estimación autenticada.

## Configuración operativa y privacidad

La conexión usa `fetch` del servidor. No se agregó un SDK ni cambió `package.json`.
Tampoco hay una migración nueva o una regeneración de tipos para este bloque.

La investigación tiene un límite compartido de 120 segundos para ambas llamadas
y un máximo de 24 acciones de herramienta, ajustado al tamaño del lote. La página
de recepción declara `maxDuration = 180`; el hosting debe permitir esa duración.
Si se agota el tiempo, se muestra un aviso y no se inventa una cotización.

Hay reutilización de resultados durante diez minutos para la misma solicitud
en una instancia del servidor, además de compartir consultas simultáneas. Es una
ayuda para evitar consultas repetidas, no una garantía entre varias instancias o
reinicios. No hay reintentos automáticos de pago ni un límite monetario global
implementado en la app. Configura el control de consumo que corresponda en tu
proyecto de API. Los tokens y las búsquedas generan consumo según sus tarifas.

A OpenAI se envían marca, modelo, variante, capacidad y descripciones de los
problemas y reparaciones. No se envían los campos de IMEI, número de serie,
cliente, sucursal, NIP, fotografías ni credenciales del equipo. Además se omiten
correos y secuencias numéricas largas detectables dentro de las descripciones;
esa limpieza no identifica todo posible dato personal escrito en texto libre.
Las dos llamadas usan `store: false`.

El prompt está separado en
`features/quotations/server/ai-quotation-prompt.ts` para poder revisarlo y ajustar
su criterio después de contrastar las primeras estimaciones reales.

## Verificar en tu Mac

```bash
npx tsc --noEmit

npx eslint \
  "app/empleado/(protected)/recepcion/page.tsx" \
  features/employee/reception \
  features/quotations \
  lib/security/live-quotation-token.ts

git diff --check
git status --short
```

Prueba primero con un equipo conocido y una o dos reparaciones cuyos precios
puedas comparar con el taller:

1. Solicita la cotización y deja terminar los cinco minutos sin respuesta técnica.
2. Pulsa `Cotizar con AI`: debe verse el estado de búsqueda y después los rangos,
   badge y fuentes, o un mensaje si no hubo información suficiente.
3. Contrasta las fuentes y los importes con la reparación y la variante correctas.
4. Acepta, termina la recepción y revisa el mínimo del anticipo y el ticket.
5. En taller, abre el pendiente, comprueba sus rangos y cotiza una reparación
   dentro y otra fuera de rango. La segunda debe esperar al cliente.
6. Revisa que la sucursal no pueda enviarlo antes de resolver lo pendiente y
   que luego continúen traslado, reparación, liquidación y entrega habituales.

Si aparece un error, la terminal registra un código técnico propio y, cuando
existe, el estado HTTP y código del proveedor. No registra la clave ni el cuerpo
completo de error. Algunos códigos útiles:

| Código | Qué revisar |
| --- | --- |
| `AI_NOT_CONFIGURED` | Variable privada de la clave y reinicio del servidor. |
| `AI_API_ACCESS` | Clave, permisos del proyecto y acceso a la API. |
| `AI_MODEL_OR_REQUEST` | Modelo disponible y código técnico adicional de OpenAI. |
| `AI_RATE_OR_QUOTA_LIMIT` | Cuota, facturación o límite de solicitudes de API. |
| `AI_TIMEOUT` / `AI_CONNECTION_ERROR` | Duración y conectividad del servidor. |
| `AI_NO_WEB_EVIDENCE` / `AI_INSUFFICIENT_INFORMATION` | Referencias insuficientes; solicitar al técnico. |
| `AI_INVALID_RESPONSE` | Resultado incompleto o inválido; no se utiliza para guardar. |

## Comprobaciones realizadas aquí

Pasaron 18 casos del proveedor, 15 de componentes/controladores y 14 del servidor
y guardado existente. Se ejecutó TypeScript estricto de los módulos afectados
con declaraciones reducidas para React/Next e interfaces de impresión.

El servidor y las reglas de negocio se probaron con el SDK real de Supabase
contra PostgreSQL local en PGlite y las migraciones del proyecto. Las respuestas
de OpenAI fueron controladas en pruebas: permitieron comprobar búsqueda exigida,
esquema, referencias, rechazos, límites, sesión, cifrado y flujo completo hasta
la cotización técnica y habilitación del envío.

No se hicieron llamadas pagadas ni una cotización real con tu cuenta. Tampoco
se ejecutaron Next completo, ESLint o un navegador real aquí. La prueba con tu
clave y los comandos anteriores son los que confirman la integración en tu proyecto.

Referencias oficiales consultadas:

- [Búsqueda web y citas](https://developers.openai.com/api/docs/guides/tools-web-search)
- [Salida estructurada](https://developers.openai.com/api/docs/guides/structured-outputs)
- [Modelo inicial GPT-6 Luna](https://developers.openai.com/api/docs/models/gpt-6-luna)
- [Configuración de una clave de API](https://developers.openai.com/api/docs/quickstart)
