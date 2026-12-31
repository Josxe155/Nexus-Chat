# Emisor FCM independiente: Nexus Chat

Opción de lanzamiento sin Blaze mediante Google Apps Script, ejecutada por la cuenta personal propietaria de `nexus-chat-56d9d`. No usa la cuenta de Cultura Viva, credenciales privadas descargadas, el bot de WhatsApp, ni modifica Firebase Hosting, reglas o la aplicación web. La tarea consulta metadatos mínimos de conversaciones y estados (no texto ni contenido multimedia) y envía solo notificaciones genéricas por FCM a dispositivos Android que optaron por esas categorías. La APK 26.139.2 registra preferencias y tokens privados con esquema 2; la versión anterior no se usa para envío remoto, para no ignorar los ajustes del usuario.

## Instalación privada

1. En la cuenta de Google propietaria de Nexus Chat crea un proyecto de Apps Script independiente, llamado **Nexus Chat · FCM**.
2. En Configuración del proyecto, activa la visualización del manifiesto y copia `Code.gs` y `appsscript.json`. Vincula el proyecto estándar de Google Cloud **nexus-chat-56d9d** (número 1003799815307), si Google lo requiere. No implementar como aplicación web ni compartir con otras cuentas.
3. Ejecuta `comprobarConexion` y concede autorización en el flujo oficial exclusivamente a la cuenta propietaria. La comprobación de FCM usa `validate_only`, nunca notifica a usuarios reales. La respuesta 400 para el token ficticio solo comprueba que la API recibe la solicitud; no demuestra entrega.
4. Cuando esté autorizado, ejecuta `activarEmisor` una sola vez. Se crea un activador cada minuto, no se envían mensajes históricos. Para detenerlo, ejecuta `detenerEmisor`.
5. Prueba con dos cuentas de prueba autorizadas, instalando la APK firmada 26.139.2 y habilitando las notificaciones. Comprueba entrega con la app principal cerrada, muteos, bloqueo, preferencias, cierre de sesión y duplicados. No utilizar cuentas reales ajenas para las pruebas.

## Límites

No es una conexión persistente. Las notificaciones pueden tardar aproximadamente un minuto, más si Google retrasa los activadores. Solo mensajes directos, grupos y estados; no llamadas entrantes instantáneas o canales de seguidores. La cuota gratuita de Apps Script y Firestore es compartida con el proyecto, se aplican cortes locales preventivos (18.000 lecturas, 9.500 solicitudes, 65 minutos de ejecución al día) además de la cuota oficial; no se activa facturación. El emisor conserva el aviso agrupado por conversación, pero adjunta un identificador por mensaje. Cuando una conversación acumula varios mensajes sin leer, consulta hasta ocho metadatos recientes en un máximo de cuatro conversaciones por ejecución y dentro de los primeros cinco segundos; el resto conserva la ruta anterior del último mensaje. No se consulta texto ni archivos. Así el trabajo nativo puede confirmar por separado los mensajes consecutivos que recibió; se mantienen los topes de lecturas, envíos y solicitudes y la deduplicación por evento/destinatario/dispositivo. No es una solución de gran escala. Si se pierde la ventana de tres minutos o se agota una cuota, se omiten avisos atrasados en lugar de enviar una ráfaga. No se garantiza recepción de datos FCM si Android fuerza la detención. Los registros no imprimen tokens, mensajes ni datos de usuarios.

`node test.cjs` prueba localmente selección de eventos, permisos, deduplicación de audiencia, documentos de dispositivo, ausencia de datos privados y construcción de payload. Incluye regresiones de mensajes consecutivos, permisos de historial, mensajes leídos/eliminados/caducados, límites y retorno a la ruta anterior ante error. No accede a producción.

## Actualización del emisor existente

Para recibir el cambio, sustituye únicamente el archivo `Code.gs` en el proyecto existente del emisor FCM y guarda. No borres sus propiedades, no vuelvas a ejecutar `activarEmisor`, no crees otro activador y no implementes una aplicación web: el activador existente `nexusTick` usa el código guardado. No se necesita volver a firmar o compilar la APK 26.139.8 para recibir los eventos adicionales. Valida después con cuentas de prueba autorizadas y dos o tres mensajes consecutivos, con la app minimizada o retirada de recientes (sin forzar detención de Android).
