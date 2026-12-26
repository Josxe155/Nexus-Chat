# Revisión de Ajustes, perfil y nuevo chat (26.112)

Se revisaron los apartados internos, además de la portada de Ajustes. Las referencias son oficiales de Telegram Android:
- [Código fuente de Ajustes](https://github.com/TelegramMessenger/Telegram-Android/blob/master/TMessagesProj/src/main/java/org/telegram/ui/SettingsActivity.java), [Cuenta](https://github.com/TelegramMessenger/Telegram-Android/blob/master/TMessagesProj/src/main/java/org/telegram/ui/UserInfoActivity.java).
- [Ajustes de chats](https://translations.telegram.org/screenshots/6474/settings/), [Privacidad](https://translations.telegram.org/screenshots/12752/settings/), [Notificaciones](https://translations.telegram.org/screenshots/12755/settings/), [Datos](https://translations.telegram.org/screenshots/12756/phrase/ResetAutomaticMediaDownload).
- [Carpetas](https://telegram.org/tour/chat-folders), [Dispositivos](https://translations.telegram.org/screenshots/1752/phrase/LinkDesktopDevice), [Ahorro de energía](https://telegram.org/blog/power-saving).
- [Color de perfil](https://translations.telegram.org/screenshots/15068), [paletas de color](https://core.telegram.org/api/colors).
- [Business](https://telegram.org/blog/telegram-business/es), [Regalos](https://telegram.org/blog/gifts-verification-platform), [Estrellas](https://telegram.org/tos/stars), [FAQ](https://telegram.org/faq).

## Correcciones
- Nuevo chat móvil: un icono SVG con el contorno y el signo más integrados, centrado y sin superponer dos dibujos.
- Perfil: vista previa, siete colores, siete opciones de icono de fondo, aplicar/cancelar y persistencia por cuenta en el navegador. En escritorio conserva el formulario de edición y añade las opciones del perfil. Los colores se aplican localmente, no se anuncian como sincronizados entre dispositivos.
- Copiar enlace de perfil: no muestra un aviso de éxito adicional al portapapeles; sí informa de un fallo de copia. Se conserva el flujo de token QR existente.
- Ajustes: reorganiza los diecisiete destinos internos de Cuenta, Chats, Privacidad, Notificaciones, Datos, Carpetas, Dispositivos, Ahorro, Idioma, Funciones gratuitas, Estrellas, Business, Regalos, Hacer una pregunta, FAQ, Funciones y Política. Se conservan controles funcionales y las capacidades propias de Nexus.
- Se mantienen gratuitas las funciones, sin simular saldo, compras, regalos de pago, revocación de otras sesiones, APIs invisibles o traducciones inexistentes. La política mostrada es la propia de Nexus.

## Verificación

Las pruebas automatizadas de Chromium usan datos ficticios y bloquean conexiones reales. La prueba de copia reproduce el resultado de un token fijo y el portapapeles del navegador, no llama al Firebase de producción. La interfaz y preferencias se prueban antes de publicar y no corresponden a dispositivos físicos ni a equivalencia completa de servicios de Telegram. Se preservan las reglas y credenciales de Firebase, la autenticación, el panel privado y las integraciones.
