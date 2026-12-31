# Nexus Chat móvil · 26.131

Se incorporan listas de difusión de texto, recordatorios locales de Nexus AI, enlaces de perfil privados del navegador, apertura de eventos en calendarios externos, confirmación de bloqueo y revisión conjunta de privacidad. Las opciones sin servicio muestran su disponibilidad antes de pedir datos. La publicación de la interfaz no activa esos servicios.

## Qué hace falta para Firebase Cloud Messaging

1. En la [consola del proyecto](https://console.firebase.google.com/project/nexus-chat-56d9d/settings/cloudmessaging), comprobar la configuración web, la API de registro de FCM, la API HTTP v1 y el par de claves Web Push. Si existe un par, reutilizar su **clave pública VAPID**. Generarlo si falta. No reemplazar un par activo sin plan de migración.
2. En la web HTTPS, comprobar compatibilidad y solicitar permiso al tocar Activar. Usar el registro existente de `public/sw.js` con `getToken`. Adaptar el formato del mensaje al receptor actual y evitar que el navegador y el servicio muestren dos avisos. Renovar el registro y desvincularlo al salir o revocar permisos.
3. En el servidor, registrar cada dispositivo con identidad autenticada y acceso privado. Validar que cada evento existe y que el destinatario pertenece al chat. Respetar bloqueo, silencio, horarios y vistas previas. Evitar incluir el texto en la pantalla bloqueada por defecto. Eliminar tokens caducados.
4. Enviar por Admin SDK o HTTP v1 con identidad de servicio de permisos mínimos. Preferir credenciales administradas. No poner claves privadas, tokens ni cuentas de servicio en el cliente, en Git ni en conversaciones. Firebase Hosting sirve la página y no ejecuta este proceso. Un acceso de despliegue a Hosting no garantiza permisos de mensajería.
5. Probar con dos cuentas de ensayo, pestaña abierta, en segundo plano y cerrada, permisos denegados, cambio de cuenta, clic sobre la notificación y aviso caducado. En iOS o iPadOS 16.4 en adelante probar la web añadida a inicio. El sistema puede demorar o suprimir entregas. Una alerta de llamada no garantiza que suene como una llamada nativa.

FCM no tiene cargo por mensaje. Para conservar el plan actual, usar un servidor de confianza ya disponible dentro de sus cuotas. Si no existe, queda pendiente el envío automático. No se activa Blaze, Cloud Functions ni Identity Platform. Una prueba manual desde la consola permite comprobar recepción una vez registrado un dispositivo.

## Requisitos por función

El estado se basa en el código. Las cuotas, permisos y credenciales de producción requieren comprobación independiente.

| Función | Base actual y lo necesario para completarla |
| --- | --- |
| Inicio y recuperación | Firebase Authentication, proveedores habilitados, dominios y enlaces de retorno autorizados. Probar recuperación y reautenticación con una cuenta de ensayo. |
| Contraseña y correo | Verificación de dirección, inicio reciente y proveedor compatible. No guardar contraseñas en el cliente. |
| Número de Nexus y nombre | Identidad de Nexus. Para cambiar número o exigir una clave de contacto se necesita validación central, unicidad y controles de abuso. |
| SMS y varias cuentas | Accesos informativos. Faltan verificación telefónica, cuotas compatibles y separación de sesiones, cachés y notificaciones. No se contratan SMS. |
| Huella y Face ID | Bloqueo local sujeto a WebAuthn, HTTPS y autenticador del dispositivo. El sistema elige biometría o PIN. Nexus no necesita datos biométricos. |
| Llaves de acceso | Falta registrar y comprobar desafíos WebAuthn en servidor, definir el dominio y permitir revocación y recuperación. |
| Segundo factor | Acceso informativo. La integración TOTP de Firebase exige Identity Platform. Queda desactivada. |
| Dispositivos vinculados | Falta emitir códigos QR de un uso con vencimiento, aprobar desde una sesión válida, crear sesiones y revocarlas. El QR de contacto solo abre el perfil. |
| Perfil, portada e información | Permisos sobre el perfil y almacenamiento de imágenes. Los enlaces HTTPS añadidos aquí son locales. La publicación requiere reglas de visibilidad y sincronización. |
| Contactos e invitaciones | Contact Picker o selector manual. Para Google, People API y consentimiento OAuth. Cámara para QR y compartir del sistema o copiar enlace. |
| Chats, respuestas, reacciones, encuestas y destacados | Sesión, permisos de conversación, reglas e índices de Firestore, sincronización y reintentos. Probar entrega entre dos usuarios. |
| Búsqueda, listas, filtros, archivo e historial | Datos cargados e índices. La búsqueda global de historiales largos requiere paginación y control de acceso. |
| Difusiones | Listas locales por cuenta de hasta 256 contactos. Revisión antes de enviar texto a chats individuales. Falta comprobar entrega real y cuotas con varios destinatarios. |
| Grupos, comunidades, canales y avisos | Roles, invitaciones, reglas de pertenencia, moderación y avisos según permisos. |
| Novedades y estados | Cámara, galería, audiencia, expiración y limpieza de archivos. Para avisos con la web cerrada se requiere FCM. |
| Mensajes temporales y conservados | Caducidad y permisos. El borrado de copias remotas requiere un proceso de limpieza autorizado. |
| Privacidad y contactos bloqueados | Reglas de lectura, audiencias y exclusiones. La revisión estricta agrupa ajustes. Restringir localmente no retira copias de otros dispositivos. |
| Cifrado verificable y chat limitado | Accesos informativos. Hace falta un protocolo auditado, gestión de claves por dispositivo y verificación de identidad antes de presentar un QR de seguridad. |
| Fotos, videos y documentos | Permiso del selector, almacenamiento autorizado, límites de tamaño, validación de tipo y limpieza. |
| Voz, grabación bloqueada y transcripción | Micrófono, MediaRecorder, códecs compatibles y proveedor de transcripción con consentimiento y cuota. |
| Emojis, GIF y stickers | Catálogo local, formatos compatibles y para búsquedas externas disponibilidad de GIPHY o KLIPY. |
| Llamadas, video y compartir pantalla | WebRTC, señalización, micrófono, cámara, TURN de Metered con cuota y credenciales temporales. Compartir pantalla depende de la API del navegador. |
| Ocultar IP y proxy | Verificar que las llamadas protegidas usen solo TURN. Un proxy general necesita infraestructura compatible y sigue sin habilitarse. |
| Notificaciones, tonos, vibración y contador | Permiso del navegador, audio autorizado y soporte de vibración y contador. Para avisos remotos seguir los cinco pasos anteriores. |
| Calendario y eventos | Archivo de calendario o apertura en Google Calendar y Outlook con confirmación. Para sincronizar cambios se necesitan OAuth, permisos y gestión de revocación. |
| Nexus AI | Proveedor y cuota de inferencia, por ejemplo Groq u OpenRouter. Proteger claves privadas en servidor. Agenda local con apertura manual. La ejecución automática requiere un programador seguro. |
| Almacenamiento, datos y descargas | Cuotas de navegador y de archivos. Los navegadores no siempre distinguen Wi-Fi, datos e itinerancia. |
| Copias y transferencia | Exportación e importación según formato. Para copias cifradas programadas faltan destino, permisos, gestión de claves y restauración probada. |
| Ubicación en tiempo real | GPS, consentimiento y caducidad. El navegador puede suspender el seguimiento en segundo plano. |
| Apariencia, iconos y accesibilidad | Preferencias locales, contraste y movimiento reducido. Cambiar el icono instalado depende del sistema. Los idiomas adicionales requieren traducciones. |
| Control parental y tratamiento privado | Accesos informativos. Requieren permisos familiares, definición de datos tratados y controles verificables en servidor. |
| Ayuda, reportes y eliminación | Servicio de moderación autenticado, gestión de incidentes y eliminación autorizada de datos propios, archivos y sesiones. Probar con cuentas desechables. |
| Actualizaciones y acceso anticipado | Hosting, manifiesto y servicio de actualización. El canal beta necesita distribución y reversión independientes. |

## Documentación oficial

[FCM web](https://firebase.google.com/docs/cloud-messaging/js/client?hl=es-419) · [Servidor de envío](https://firebase.google.com/docs/cloud-messaging/send/v1-api?hl=es-419) · [Planes](https://firebase.google.com/pricing?hl=es-419) · [TOTP](https://firebase.google.com/docs/auth/web/totp-mfa?hl=es-419) · [Web Push en iOS](https://webkit.org/blog/13878/web-push-for-web-apps-on-ios-and-ipados/)
