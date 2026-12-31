# Nexus Chat · Android

Aplicación Android instalable de Nexus Chat 26.139, basada en la web publicada y en Trusted Web Activity. Utiliza el motor del navegador del dispositivo en vez de un WebView que interceptaría la autenticación de Google. Mantiene el origen HTTPS oficial, el backend y la interfaz web vigente; no añade permisos de lectura masiva de la galería.

- Android 6.0 o superior; Chrome u otro navegador compatible actualizado.
- Descarga el APK firmado del directorio `downloads/` de la rama de distribución.
- La aplicación requiere internet para el servicio de mensajería.
- Pantalla completa requiere publicar `android/assetlinks.json` como `https://nexus-chat-nc.web.app/.well-known/assetlinks.json`. Antes de validar la asociación, el navegador muestra su barra de seguridad. No se ha modificado Firebase Hosting.
- El código y las credenciales de autenticación de la web no se alteran. El acceso a multimedia lo controla el navegador.
- Compilación: JDK 17 o 21, Android SDK 35, Gradle 8.10.2: `gradle -p android assembleRelease`. Firma el APK con la clave privada de la app (nunca compartir ni subir al repositorio).
- La clave y la huella de firma deben permanecer estables para actualizaciones instalables.

## Compatibilidad y consumo

El paquete reutiliza el motor de Chrome (o navegador compatible), sin Electron ni una copia del motor Chromium. Está orientado a dispositivos con 4 GB de RAM o más, pero el consumo final depende del navegador, chats, llamadas y archivos abiertos. En PC con 4 GB, utiliza el sitio actual o instálalo como aplicación desde Chrome/Edge si el menú lo permite. No hay APK para Windows.

Prueba de carga del sitio 26.139 en Chromium: 360 × 800 (móvil) y 1366 × 768 (PC), CPU emulada 4× más lenta, HTTP 200, pantalla de entrada visible, sin desbordamiento horizontal ni excepciones JS. Heap JS inicial observado: 9,5 MiB en ambas pruebas (no es el consumo total de RAM). No se ha probado físicamente en un teléfono de 4 GB ni en un equipo de 4 GB.
