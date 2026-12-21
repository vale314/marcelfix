# Ticket interno de equipo · Qian QOP-T58UB-RP

El botón **Imprimir ticket** genera una etiqueta interna en PDF para la caja
del equipo. Comparte una sola plantilla entre administrador, empleado y la
pantalla de recepción exitosa.

## Formato y contenido

- Rollo de 58 mm y contenido dentro de los 48 mm imprimibles del modelo Qian.
- Blanco y negro; longitud calculada a partir del contenido.
- Los casos extensos se dividen en páginas de hasta 500 mm, con folio y
  numeración en cada página. Las descripciones se conservan completas.
- Encabezado MARCEL FIX, fecha/hora de generación y folio destacado.
- Marca/modelo, número de modelo, capacidad, color, IMEI y serie cuando existen.
- Sucursal de recepción, ingreso original, empleado que recibió y nombre del cliente.
- Problema general, subfolios, categorías, descripciones, estado y autorización
  de cada reparación, incluyendo la respuesta al adicional si existe.
- Estado físico registrado al ingresar.
- QR y CODE128 al final: ambos codifican **el mismo folio existente**, como
  MF-00006. Sus márgenes de lectura forman parte de las imágenes.

Los PDF separados de QR y barras también utilizan papel de 58 mm. Las vistas
previas de los códigos en la aplicación y los manifiestos de traslado conservan
su generador actual.

El ticket utiliza una lista explícita de datos: no consulta el teléfono del
cliente, pagos, precios, PIN, patrón ni credenciales. La base actual no tiene un
campo de accesorios ni de tipo de equipo; no se agregan campos ni valores
supuestos. Si se necesitan, deben definirse en otro cambio funcional.

## Datos y permisos

Cada clic en el ticket consulta el folio guardado de nuevo. Así, también desde
la pantalla de recepción, la impresión usa fechas originales y autorizaciones
vigentes, en vez de los valores temporales del formulario.

- Empleado: sesión de sucursal válida y consulta limitada a esa sucursal.
- Administrador: rol admin con aal2 y el mismo cliente Supabase con RLS del expediente.
- Fecha de impresión tomada del servidor; fechas mostradas en America/Mexico_City.
- La pestaña del PDF se abre durante el clic, antes de esperar la consulta, para
  conservar el funcionamiento con bloqueadores de ventanas emergentes.

No requiere migraciones SQL, nuevas dependencias ni cambios de variables de entorno.

## Aplicación y comprobación

El paquete contiene `aplicar.mjs`, que compara los archivos con el ZIP recibido,
crea un respaldo junto al proyecto y modifica únicamente los archivos listados
en `manifest.json`. Si encuentra ediciones locales diferentes, se detiene antes
de escribir. En ese caso, conserva tus archivos y comparte los que indique.

Después de aplicar, reinicia el servidor y prueba:

1. Administrador: Equipos / Reparaciones → detalle → Acciones → Imprimir ticket.
2. Empleado: detalle del equipo → Acciones → Imprimir ticket.
3. Nueva recepción: después de guardar → Imprimir ticket.
4. Botones individuales de QR y código de barras.
5. Folios con cotización técnica, con estimación IA y con reparaciones múltiples.
6. Reimprimir después de cambiar una autorización: nueva fecha de impresión y
   estado actual, conservando la fecha de ingreso.

El PDF de muestra incluido usa datos ficticios; sus códigos no identifican un
equipo de prueba creado por el instalador.

## Validación realizada

- Compilación de Next.js y revisión de TypeScript.
- ESLint sin errores en los archivos del cambio. El proyecto tiene dos avisos
  de hooks previos, en archivos ajenos al ticket.
- Casos PDF normal, datos opcionales ausentes y texto extenso con 18 reparaciones.
- Comprobación del ancho de 58 mm, texto dentro de los 48 mm y ausencia de recortes.
- Fechas de CDMX, caracteres españoles y lectura de QR/CODE128 después de
  rasterizar el PDF a 203 DPI; ambos devuelven MF-00006.
- Pruebas de aislamiento por sucursal, rechazo sin sesión y admin con rol/MFA.

## Prueba física pendiente

La impresión desde la tablet debe comprobarse con el sistema operativo y la
aplicación/servicio de impresión que utilice el cliente. Poder generar o abrir
el PDF no confirma que el navegador lo pueda enviar por Bluetooth directamente.
Primero verifica una impresión de prueba con la Qian desde esa misma tablet.

En el servicio de impresión que lo permita, selecciona papel de 58 mm, escala
100 % / tamaño real y evita agregar márgenes o encabezados adicionales. Verifica
que coincidan con la configuración del controlador o de la aplicación. Si el
servicio no respeta el tamaño del PDF, habrá que ajustar esa integración antes
de dar la impresión por terminada. El corte de esta impresora es manual.
