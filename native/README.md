# Nexus Chat · aplicaciones instalables (vista previa)

Android y Windows empaquetan los recursos de Nexus Chat Web en sus propios binarios: no son accesos directos al sitio. Android usa WebView del sistema y Windows WebView2. Los servicios de Firebase siguen en la nube y requieren conexión.

## Base y versiones

- Web incorporada: **26.146**, commit `106cd7c8df4be5472bc11c85e602a8a2e93474b4`.
- Android: **26.146.7**, paquete `com.nexuschat.mobile`, firma persistente para instalar actualizaciones sin borrar datos.
- Windows: **26.146.1 Preview**, x64, firma Authenticode con certificado propio. Windows puede mostrar advertencias de confianza.

El archivo `web-base.json` fija la base; `verify-web-base.mjs` comprueba que la versión compilada coincide antes de publicar cada instalador. Los cambios nativos se aplican solo a una copia de compilación. No se modifica Firebase Hosting ni se publican reglas de seguridad desde estos flujos.

## Funciones y límites

- Android solicita micrófono, cámara, notificaciones y ubicación de manera secuencial. En la revisión inicial, «Volver a intentar» aparece después de una acción explícita; volver a revisar no repite los diálogos del sistema. El permiso de notificaciones concedido al continuar activa los avisos cuando no existe una desactivación previa explícita. La galería respeta el acceso concedido por tipo de archivo; muestra hasta 50 archivos por categoría con acceso limitado y pagina los autorizados completos.
- Android accede a cámara y micrófono mediante los permisos del sistema y separa la vista previa de foto de la captura de audio. La ubicación usa el proveedor nativo exclusivamente en primer plano y respeta la precisión autorizada.
- Android permite comprobar manualmente las versiones desde Ajustes > Acerca de Nexus Chat > Actualizar Nexus Chat. Descarga únicamente APK oficiales más recientes, verifica su paquete, firma y versión, y abre el instalador de Android para confirmar la actualización. No instala automáticamente ni cambia los permisos de seguridad sin la intervención del usuario. Android conserva los datos durante actualizaciones compatibles de la APK. Android 10 o superior puede ofrecer conservar datos al desinstalar (según el instalador del dispositivo); no se activa copia automática en la nube.
- FCM registra el dispositivo de la sesión autorizada y permite avisos y recibos en segundo plano. El emisor de Apps Script ejecuta una consulta cada minuto, con deduplicación y límites de cuota; FCM transporta identificadores mínimos, sin texto ni fotos. El dispositivo puede resolver nombre y vista previa autorizados por la sesión del destinatario si se permiten vistas previas y el chat no está restringido. Agrupa notificaciones por conversación, muestra hora y duración de notas de voz cuando consta o puede determinarse de un encabezado WAV autorizado. El cliente renueva el registro privado si el SDK cambia su token. Las notificaciones pueden demorarse por políticas de Android/red, y no se reciben tras forzar la detención de la aplicación hasta reabrirla.
- Las llamadas entrantes tienen avisos de Android con nombre, foto de perfil permitida, tono y acciones de aceptar o rechazar. Para recepción más sostenida, Android mantiene disponibles las llamadas por defecto después del inicio de sesión si los avisos están habilitados, con la notificación permanente requerida por el sistema. No hay un ajuste adicional de disponibilidad. El emisor FCM por minuto es respaldo para invitaciones todavía vigentes; no garantiza llamadas instantáneas tras cerrar o forzar detención de la app. No captura audio ni video antes de aceptar.
- Google en Android utiliza Credential Manager; Windows abre el navegador predeterminado y recibe el resultado con callback local. Las claves de los servicios externos se gestionan fuera de los binarios mediante el intermediario autenticado; no se guardan credenciales privadas de proveedores en la web incorporada.
- Windows conserva su interfaz de escritorio al cambiar el ancho de la ventana. Android utiliza el diseño móvil y respeta las barras del sistema. Ambos evitan instalar Chromium/Electron adicional. Objetivo de memoria: dispositivos con 4 GB o más; el uso real de memoria, las notificaciones, la autenticación, las llamadas y los archivos aún requieren verificación física. No incluye WhatsApp Business ni integraciones de publicación en redes externas.

## Compilación

Los flujos `native-preview.yml` y `native-windows.yml` contienen los pasos reproducibles de preparación, pruebas, empaquetado, firma y publicación. Solo se publican los candidatos cuando superan las comprobaciones. No se requieren planes de pago. Android usa JDK 17, SDK 35 y Gradle 8.10.2; Windows requiere .NET 10, WebView2 Runtime y certificado administrado mediante los secretos del repositorio. Nunca copies claves de firma, secretos OAuth ni credenciales privadas a estos archivos.
