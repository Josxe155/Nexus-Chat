# Nexus Chat · aplicaciones instalables (vista previa)

Estas aplicaciones empaquetan los recursos de la interfaz React de Nexus Chat dentro de los ejecutables. **No abren la página web de Firebase ni lanzan Chrome o Edge como acceso directo.** Android usa el WebView del sistema; Windows usa el componente WebView2 del sistema en una ventana propia. Los servicios de Firebase siguen en la nube: los mensajes no funcionan sin conexión.

Esta versión conserva el código de chat y su diseño, sin modificar el sitio público ni las reglas de Firebase. La autenticación con Google de la web no está disponible en esta compilación integrada porque Google impide OAuth en WebViews. Para producción se necesita registrar el cliente OAuth correspondiente a cada plataforma y configurar la autenticación nativa/externa con retorno seguro. El correo/contraseña y el invitado conservan su implementación, pero deben probarse con cuentas de prueba antes de una distribución estable. Tampoco se han validado las llamadas, notificaciones push, descargas, integraciones de Google ni todos los permisos. No contiene WhatsApp Business.

El APK de prueba tiene un identificador separado y una firma temporal de compilación; no reemplaza la APK previa y no debe usarse para actualizaciones de producción. El .exe no tiene certificado Authenticode. Reutilizan el motor del sistema, sin Chromium/Electron adicional, para reducir consumo en equipos desde 4 GB; no hay aún pruebas físicas de memoria. Windows 10/11 x64 necesita WebView2 Runtime; Android 6+ necesita System WebView actualizado.

## Compilación
1. En la raíz: `npm ci`, `VITE_NEXUS_NATIVE=1 npm run build:hosting`.
2. Android: JDK 17, SDK 35 y Gradle 8.10.2. Configura la clave de prueba en `NEXUS_PREVIEW_KEYSTORE` y `NEXUS_PREVIEW_PASSWORD`, luego `gradle -p native/android assembleRelease`.
3. Windows: comprime el contenido de `dist/` a `native/windows/frontend.zip`, luego `dotnet publish native/windows/NexusChat.csproj -c Release -r win-x64 -o output` usando SDK .NET 10.
4. La compilación y publicación de prueba se automatiza únicamente en la rama `native-apps`, sin desplegar Firebase. Los recursos quedan integrados en los binarios y no se descargan al abrir la aplicación.

## Trabajo Android 26.139.1

La rama contiene únicamente adaptaciones adicionales para la APK. `apply-native-web.mjs` transforma una copia desechable de los archivos base durante la compilación CI: no modifica ni publica la web. Android incluye la interfaz local, selector de galería con miniaturas de fotos/videos autorizados (acceso parcial de Android 14+), capacidad de selección en estados y adjuntos, y canales de notificaciones del sistema. La integración de Google usa Credential Manager, no una ventana OAuth dentro del WebView. FCM registra el token en un documento privado de la propia cuenta; no hay todavía emisor confiable que despache automáticamente notificaciones con la aplicación cerrada. Se requiere verificación con un teléfono real, incluyendo las subfunciones de llamadas, Google Drive, contactos, descargas y demás permisos. La clave permanente está en los secretos del repositorio, nunca en los archivos o en el APK.
